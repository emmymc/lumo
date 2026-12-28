/* Envía los recordatorios de lectura de Lomo, aunque la app esté cerrada. Corre en Cloudflare Workers, plan gratis.
   Cada minuto mira a quién le toca y manda la notificación por Web Push. No lleva claves que copiar: la de envío se crea sola la primera vez.

   cuentas   gatito y texto del aviso de cada persona
   turnos    día (0 es lunes) y hora local de cada aviso
   aparatos  dónde recibirlos y en qué zona horaria */
import { DurableObject } from 'cloudflare:workers';
import { cifra, creaClave, firma } from './push.js';
import { quienEs } from './sesion.js';

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST', 'access-control-max-age': '86400' };
const di = (o, status = 200) => Response.json(o, { status, headers: CORS });
/* Solo los servicios de notificaciones de los navegadores: así nadie usa esto para llamar a otros sitios */
const SERVICIOS = /^(fcm\.googleapis\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*notify\.windows\.com)$/;
const PELAJES = ['tinta', 'esmoquin', 'canela', 'humo', 'nieve', 'siames'], MAXAP = 10, MAXHORAS = 4;
const texto = (v, n) => String(v ?? '').slice(0, n);

export default {
  async fetch(q, env) {
    if (q.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const a = env.AVISOS.get(env.AVISOS.idFromName('lomo')), ruta = new URL(q.url).pathname;
    if (q.method === 'GET' && ruta === '/') return di({ lomo: 'avisos', clave: await a.clave() });
    if (q.method !== 'POST') return di({ error: 'no existe' }, 404);
    let d; try { const t = await q.text(); if (t.length > 8000) throw 0; d = JSON.parse(t); if (!d || typeof d !== 'object') throw 0; } catch { return di({ error: 'datos' }, 400); }
    if (ruta === '/quitar') { await a.quitar(texto(d.endpoint, 1000)); return di({ ok: true }); }
    const uid = await quienEs(d.token, env); if (!uid) return di({ error: 'sesión' }, 401);
    if (ruta === '/borrar') { await a.borrar(uid); return di({ ok: true }); }
    if (ruta === '/prueba') return di({ ok: await a.prueba(uid, texto(d.endpoint, 1000)) });
    if (ruta !== '/guardar') return di({ error: 'no existe' }, 404);
    const horas = []; for (let i = 0; i < 7; i++) for (const h of [...new Set(Array.isArray(d.horas?.[i]) ? d.horas[i] : [])].slice(0, MAXHORAS)) if (/^([01]\d|2[0-3]):[0-5]\d$/.test(h)) horas.push([i, h]);
    let ap = null; if (d.aparato) { ap = aparato(d.aparato, env); if (!ap) return di({ error: 'aparato' }, 400); }
    await a.guardar(uid, { gato: texto(d.gato, 40) || 'Lomo', pelaje: PELAJES.includes(d.pelaje) ? d.pelaje : 'tinta', texto: texto(d.texto, 300) }, horas, ap);
    return di({ ok: true });
  },
  async scheduled(c, env) { await env.AVISOS.get(env.AVISOS.idFromName('lomo')).minuto(c.scheduledTime); }
};

function aparato(x, env) {
  try {
    const u = new URL(x.endpoint); if (!(u.protocol === 'https:' && SERVICIOS.test(u.hostname)) && !(env.EMULADOR && u.hostname === '127.0.0.1')) return null;
    if (u.href.length > 1000 || !/^[\w-]{80,100}$/.test(x.p256dh) || !/^[\w-]{16,40}$/.test(x.auth)) return null;
    new Intl.DateTimeFormat('en', { timeZone: x.zona }); return { endpoint: u.href, p256dh: x.p256dh, auth: x.auth, zona: x.zona };
  } catch { return null; }
}

/* Día y hora de un minuto en una zona horaria */
function local(ms, zona) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zona, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(ms).map(x => [x.type, x.value]));
  return [['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday), `${p.hour}:${p.minute}`];
}

export class Avisos extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.q = (s, ...v) => ctx.storage.sql.exec(s, ...v).toArray();
    this.q(`CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)`);
    this.q(`CREATE TABLE IF NOT EXISTS cuentas (uid TEXT PRIMARY KEY, gato TEXT, pelaje TEXT, texto TEXT)`);
    this.q(`CREATE TABLE IF NOT EXISTS turnos (dia INTEGER, hora TEXT, uid TEXT, PRIMARY KEY (dia, hora, uid)) WITHOUT ROWID`);
    this.q(`CREATE INDEX IF NOT EXISTS turnos_uid ON turnos (uid)`);
    this.q(`CREATE TABLE IF NOT EXISTS aparatos (endpoint TEXT PRIMARY KEY, uid TEXT, p256dh TEXT, auth TEXT, zona TEXT, ts INTEGER)`);
    this.q(`CREATE INDEX IF NOT EXISTS aparatos_uid ON aparatos (uid)`);
    this.q(`CREATE INDEX IF NOT EXISTS aparatos_zona ON aparatos (zona)`);
  }
  async llaves() {
    if (this._k) return this._k;
    let f = this.q(`SELECT v FROM meta WHERE k = 'vapid'`)[0];
    if (!f) { const n = JSON.stringify(await creaClave()); this.q(`INSERT OR IGNORE INTO meta VALUES ('vapid', ?)`, n); f = this.q(`SELECT v FROM meta WHERE k = 'vapid'`)[0]; }
    return this._k = JSON.parse(f.v);
  }
  async clave() { return (await this.llaves()).publica; }

  guardar(uid, c, horas, ap) {
    this.ctx.storage.transactionSync(() => {
      if (ap) {
        const antes = this.q(`SELECT uid FROM aparatos WHERE endpoint = ?`, ap.endpoint)[0]?.uid;
        this.q(`INSERT OR REPLACE INTO aparatos VALUES (?, ?, ?, ?, ?, ?)`, ap.endpoint, uid, ap.p256dh, ap.auth, ap.zona, Date.now());
        this.q(`DELETE FROM aparatos WHERE uid = ? AND endpoint NOT IN (SELECT endpoint FROM aparatos WHERE uid = ? ORDER BY ts DESC LIMIT ${MAXAP})`, uid, uid);
        if (antes && antes !== uid) this.limpia(antes);
      }
      /* Sin ningún aparato no hace falta guardar nada de la persona */
      if (!this.q(`SELECT 1 FROM aparatos WHERE uid = ? LIMIT 1`, uid).length) return;
      this.q(`INSERT OR REPLACE INTO cuentas VALUES (?, ?, ?, ?)`, uid, c.gato, c.pelaje, c.texto);
      this.q(`DELETE FROM turnos WHERE uid = ?`, uid);
      for (const [d, h] of horas) this.q(`INSERT OR IGNORE INTO turnos VALUES (?, ?, ?)`, d, h, uid);
    });
  }
  limpia(uid) { if (!this.q(`SELECT 1 FROM aparatos WHERE uid = ? LIMIT 1`, uid).length) this.borrar(uid); }
  quitar(endpoint) { const a = this.q(`SELECT uid FROM aparatos WHERE endpoint = ?`, endpoint)[0]; if (!a) return; this.q(`DELETE FROM aparatos WHERE endpoint = ?`, endpoint); this.limpia(a.uid); }
  borrar(uid) { for (const t of ['aparatos', 'turnos', 'cuentas']) this.q(`DELETE FROM ${t} WHERE uid = ?`, uid); }

  async prueba(uid, endpoint) {
    const a = this.q(`SELECT a.*, c.gato, c.pelaje, c.texto FROM aparatos a JOIN cuentas c ON c.uid = a.uid WHERE a.uid = ? AND a.endpoint = ?`, uid, endpoint)[0];
    return !!a && this.envia(a);
  }
  /* Si Cloudflare se saltó algún minuto, lo recupera (hasta 10 atrás). Se anota antes de enviar para no repetir avisos. */
  async minuto(ms) {
    const ya = Math.floor(ms / 6e4), ult = +(this.q(`SELECT v FROM meta WHERE k = 'ultimo'`)[0]?.v || ya - 1); if (ya <= ult) return;
    this.q(`INSERT OR REPLACE INTO meta VALUES ('ultimo', ?)`, String(ya));
    const van = new Map, zonas = this.q(`SELECT DISTINCT zona FROM aparatos`);
    for (let m = Math.max(ult + 1, ya - 10); m <= ya; m++) for (const { zona } of zonas)
      for (const a of this.q(`SELECT a.*, c.gato, c.pelaje, c.texto FROM turnos t JOIN aparatos a ON a.uid = t.uid JOIN cuentas c ON c.uid = t.uid WHERE t.dia = ? AND t.hora = ? AND a.zona = ?`, ...local(m * 6e4, zona), zona)) van.set(a.endpoint, a);
    await Promise.all([...van.values()].map(a => this.envia(a)));
  }
  async envia(a, otra = true) {
    try {
      const k = await this.llaves(), r = await fetch(a.endpoint, {
        method: 'POST', body: await cifra(JSON.stringify({ t: a.gato, b: a.texto, g: a.pelaje }), a.p256dh, a.auth),
        headers: { authorization: await firma(k, new URL(a.endpoint).origin), 'content-type': 'application/octet-stream', 'content-encoding': 'aes128gcm', ttl: '3600', urgency: 'high' }
      });
      await r.body?.cancel();
      if (r.ok) return true;
      if (r.status === 404 || r.status === 410) { this.quitar(a.endpoint); return false; } // ese aparato ya no recibe avisos
      console.error('aviso rechazado', r.status, new URL(a.endpoint).hostname);
      if (r.status < 500) return false;
    } catch (e) { console.error('aviso sin enviar', e.message); }
    if (!otra) return false;
    await new Promise(r => setTimeout(r, 2000)); return this.envia(a, false);
  }
}
