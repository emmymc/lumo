/* Recordatorios en este aparato. El que los envía a su hora está en avisos/ (Cloudflare); aquí solo se activa y se le dicen las horas. */
window.Avisos = (() => {
  const URLA = window.AVISOS_URL, ua = navigator.userAgent, puede = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), sola = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  let sub = null, visto = false, ocupado = false, cambio = () => {}, ultimo = '', tm, enviando = Promise.resolve(), fin = false;
  const pide = async (ruta, d) => { const r = await fetch(URLA + ruta, d && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d), signal: AbortSignal.timeout(12000) }); if (!r.ok) throw Error('avisos ' + r.status); return r.json(); };
  const llaves = s => { const { endpoint, keys } = s.toJSON(); return { endpoint, p256dh: keys.p256dh, auth: keys.auth, zona: Intl.DateTimeFormat().resolvedOptions().timeZone }; };
  const listo = puede && URLA ? navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(async r => { sub = await r.pushManager.getSubscription(); return r; }).catch(() => null).finally(() => { visto = true; cambio(); }) : Promise.resolve(null);
  return {
    alCambiar: f => cambio = f,
    get activo() { return !!sub; },
    /* sin: aún no hay quien los envíe · app: instalador de Android o computadora · ios: falta ponerla en la pantalla de inicio */
    get estado() {
      if (!URLA) return 'sin'; if (window.LomoAndroid || /Electron/.test(ua)) return 'app'; if (ios && !sola) return 'ios'; if (!puede) return 'no';
      return Notification.permission === 'denied' ? 'bloqueado' : !visto ? '' : ocupado ? 'ocupado' : sub && Notification.permission === 'granted' ? 'listo' : 'falta';
    },
    /* datos: { gato, pelaje, texto, horas }. Hay que llamarla desde un toque: el navegador pide permiso */
    async activar(datos) {
      if (await Notification.requestPermission() !== 'granted') { cambio(); return false; }
      ocupado = true; cambio();
      try {
        const r = await listo; if (!r) throw Error('sin service worker');
        const { clave } = await pide('/'), k = Uint8Array.from(atob(clave.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
        const vieja = await r.pushManager.getSubscription(); if (vieja) await vieja.unsubscribe();
        const s = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k });
        await pide('/guardar', { ...datos, token: await Cuenta.token(), aparato: llaves(s) }); sub = s; ultimo = JSON.stringify(datos); return true;
      } finally { ocupado = false; cambio(); }
    },
    /* Cada cambio de horas, gatito o libro llega al que envía. Sin internet se intenta otra vez al volver o al abrir Lomo */
    sincroniza(datos) {
      if (!URLA || !visto || fin) return; const j = JSON.stringify(datos); if (j === ultimo) return; ultimo = j; clearTimeout(tm);
      /* De uno en uno, para que el último cambio sea también el último en llegar */
      tm = setTimeout(() => { enviando = enviando.then(async () => { try { await pide('/guardar', { ...datos, token: await Cuenta.token(), ...(sub && Notification.permission === 'granted' ? { aparato: llaves(sub) } : {}) }); } catch { if (ultimo === j) ultimo = ''; } }); }, 1500);
    },
    async prueba() { return (await pide('/prueba', { token: await Cuenta.token(), endpoint: sub.endpoint })).ok; },
    /* Un envío de horas a medio camino volvería a apuntar el aparato: primero se espera a que termine */
    async quitar() { const s = sub; if (!s) return; sub = null; cambio(); await enviando; await Promise.allSettled([s.unsubscribe(), pide('/quitar', { endpoint: s.endpoint })]); },
    async borrar() { if (!URLA) return; fin = true; clearTimeout(tm); try { await enviando; await pide('/borrar', { token: await Cuenta.token() }); } catch (e) { fin = false; throw e; } await sub?.unsubscribe().catch(() => {}); sub = null; }
  };
})();
