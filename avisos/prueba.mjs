/* Corre el Worker de verdad (wrangler dev) con un servicio de notificaciones de mentira y descifra lo que llega */
import { spawn } from 'node:child_process'; import http from 'node:http'; import crypto from 'node:crypto'; import assert from 'node:assert/strict'; import { mkdtempSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import path from 'node:path';
import { quienEs } from './src/sesion.js';
const P = 8790, U = `http://127.0.0.1:${P}`, b = s => Buffer.from(s, 'base64url'), dir = mkdtempSync(path.join(tmpdir(), 'avisos-'));
const llega = []; let responde = 201;
const push = http.createServer((q, r) => { const c = []; q.on('data', x => c.push(x)).on('end', () => { llega.push({ ruta: q.url, h: q.headers, c: Buffer.concat(c) }); r.writeHead(responde); r.end(); }); }).listen(0, '127.0.0.1'); await new Promise(r => push.on('listening', r)); const PP = push.address().port;
const w = spawn('npx', ['wrangler', 'dev', '--port', P, '--ip', '127.0.0.1', '--var', 'EMULADOR:1', '--persist-to', dir], { stdio: ['ignore', 'pipe', 'pipe'], detached: true, env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' } }); let log = ''; for (const s of [w.stdout, w.stderr]) s.on('data', x => log += x);
const token = (sub, o = {}) => ['{"alg":"none"}', JSON.stringify({ aud: 'lumo-b4107', iss: 'https://securetoken.google.com/lumo-b4107', sub, iat: Date.now() / 1e3 | 0, exp: Date.now() / 1e3 + 3600 | 0, ...o })].map(x => Buffer.from(x).toString('base64url')).join('.') + '.';
const pide = async (r, d) => { const x = await fetch(U + r, { method: 'POST', body: JSON.stringify(d) }); return [x.status, await x.json()]; };
const ap = (n, zona) => { const e = crypto.createECDH('prime256v1'); e.generateKeys(); const auth = crypto.randomBytes(16); return { e, auth, d: { endpoint: `http://127.0.0.1:${PP}/${n}`, p256dh: e.getPublicKey('base64url'), auth: auth.toString('base64url'), zona } }; };
const hk = (sal, ikm, info, n) => Buffer.from(crypto.hkdfSync('sha256', ikm, sal, info, n));
const abre = (a, c) => { const sal = c.subarray(0, 16), n = c[20], pub = c.subarray(21, 21 + n), x = c.subarray(21 + n), ikm = hk(a.auth, a.e.computeSecret(pub), Buffer.concat([Buffer.from('WebPush: info\0'), a.e.getPublicKey(), pub]), 32), d = crypto.createDecipheriv('aes-128-gcm', hk(sal, ikm, 'Content-Encoding: aes128gcm\0', 16), hk(sal, ikm, 'Content-Encoding: nonce\0', 12)); d.setAuthTag(x.subarray(-16)); const t = Buffer.concat([d.update(x.subarray(0, -16)), d.final()]); assert.equal(t.at(-1), 2); return JSON.parse(t.subarray(0, -1)); };
const toca = async ms => { llega.length = 0; const r = await fetch(`${U}/cdn-cgi/handler/scheduled?cron=*+*+*+*+*&time=${ms}`); assert.equal(r.status, 200, await r.text()); return llega.map(x => x.ruta).sort(); };
/* La firma de Google de verdad: acepta la buena y rechaza una cambiada, vencida o sin firma */
async function sesiones() {
  const R = { modulusLength: 2048 }, buena = crypto.generateKeyPairSync('rsa', R), mala = crypto.generateKeyPairSync('rsa', R), f = globalThis.fetch, env = { PROYECTO: 'lumo-b4107' };
  globalThis.fetch = async () => Response.json({ keys: [{ ...buena.publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' }] });
  const hace = (k, kid = 'k1', o) => { const x = Buffer.from(JSON.stringify({ alg: 'RS256', kid })).toString('base64url') + '.' + token('ana', o).split('.')[1]; return x + '.' + crypto.sign('sha256', x, k).toString('base64url'); };
  try { assert.equal(await quienEs(hace(buena.privateKey), env), 'ana'); for (const t of [hace(mala.privateKey), hace(buena.privateKey, 'k2'), hace(buena.privateKey, 'k1', { exp: 1 }), hace(buena.privateKey, 'k1', { aud: 'x' }), token('ana'), '', undefined]) assert.equal(await quienEs(t, env), null); }
  finally { globalThis.fetch = f; }
}
try {
  await sesiones();
  let clave; for (let i = 0; i < 120 && !clave; i++) { clave = (await fetch(U).then(r => r.json()).catch(() => ({}))).clave; if (!clave) await new Promise(r => setTimeout(r, 250)); }
  assert.equal(b(clave).length, 65); assert.equal((await fetch(U).then(r => r.json())).clave, clave);
  const N = (o = {}) => ({ gato: 'Noah', pelaje: 'tinta', texto: '«1984» te está esperando, ñandú.', horas: [['09:00', '21:00'], ['07:30'], [], [], [], [], ['21:00']], ...o });
  const pr = ap('pr', 'America/Puerto_Rico'), es = ap('es', 'Europe/Madrid'), otro = ap('otro', 'America/Puerto_Rico');
  assert.equal((await pide('/guardar', { ...N(), aparato: pr.d }))[0], 401); assert.equal((await pide('/guardar', { ...N(), token: token('a', { exp: 1 }), aparato: pr.d }))[0], 401); assert.equal((await pide('/guardar', { ...N(), token: token('a', { aud: 'x' }), aparato: pr.d }))[0], 401);
  for (const endpoint of ['https://malo.example/x', 'https://fcm.googleapis.com.malo.example/x', 'http://fcm.googleapis.com/x']) assert.equal((await pide('/guardar', { ...N(), token: token('a'), aparato: { ...pr.d, endpoint } }))[0], 400);
  assert.equal((await pide('/guardar', { ...N(), token: token('a'), aparato: pr.d }))[0], 200); assert.equal((await pide('/guardar', { ...N(), token: token('a'), aparato: es.d }))[0], 200);
  assert.equal((await pide('/guardar', { ...N({ gato: 'Otro' }), token: token('b'), aparato: otro.d }))[0], 200);
  assert.deepEqual((await pide('/prueba', { token: token('a'), endpoint: pr.d.endpoint }))[1], { ok: true }); assert.deepEqual((await pide('/prueba', { token: token('b'), endpoint: pr.d.endpoint }))[1], { ok: false });
  const m = llega[0]; assert.deepEqual(abre(pr, m.c), { t: 'Noah', b: N().texto, g: 'tinta' }); assert.equal(m.h['content-encoding'], 'aes128gcm');
  const [, t, k] = /^vapid t=([^,]+), k=(.+)$/.exec(m.h.authorization), [h, p, s] = t.split('.'); assert.equal(k, clave); assert.equal(JSON.parse(b(p)).aud, `http://127.0.0.1:${PP}`);
  const x = b(clave); assert.ok(crypto.verify('sha256', Buffer.from(h + '.' + p), { key: crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: x.subarray(1, 33).toString('base64url'), y: x.subarray(33).toString('base64url') }, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, b(s)));
  /* Lunes 4 de enero de 2027. Puerto Rico es UTC−4, Madrid UTC+1 */
  const T = s => Date.parse(s + 'Z');
  assert.deepEqual(await toca(T('2027-01-04T08:00')), ['/es']); assert.deepEqual(await toca(T('2027-01-04T08:00')), []); // no repite
  assert.deepEqual(await toca(T('2027-01-04T12:59')), []); assert.deepEqual(await toca(T('2027-01-04T13:00')), ['/otro', '/pr']);
  assert.deepEqual(await toca(T('2027-01-05T01:00')), ['/otro', '/pr']); // el segundo del lunes: 9 p. m. en Puerto Rico, ya martes en UTC
  assert.deepEqual(await toca(T('2027-01-05T11:28')), []); assert.deepEqual(await toca(T('2027-01-05T11:33')), ['/otro', '/pr']); // recupera minutos saltados
  assert.equal((await pide('/guardar', { ...N({ horas: [[], [], ['10:00'], [], [], [], []] }), token: token('a') }))[0], 200); // cambiar horas desde otro aparato
  assert.deepEqual(await toca(T('2027-01-06T14:00')), ['/pr']); await pide('/quitar', { endpoint: otro.d.endpoint });
  responde = 410; assert.deepEqual(await toca(T('2027-01-13T14:00')), ['/pr']); responde = 201; assert.deepEqual(await toca(T('2027-01-20T14:00')), []); // vencido: se borra
  assert.equal((await pide('/borrar', { token: token('a') }))[0], 200); assert.deepEqual(await toca(T('2027-01-27T09:00')), []); assert.deepEqual((await pide('/prueba', { token: token('a'), endpoint: es.d.endpoint }))[1], { ok: false });
  console.log('Avisos: todo bien');
} catch (e) { console.error(e, '\n', log.slice(-2500)); process.exitCode = 1; }
finally { try { process.kill(-w.pid, 'SIGTERM'); } catch { } push.close(); setTimeout(() => { rmSync(dir, { recursive: true, force: true }); process.exit(); }, 800); }
