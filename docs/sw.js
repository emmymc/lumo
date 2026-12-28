/* Recibe los recordatorios aunque Lomo esté cerrado. No guarda archivos ni toca la carga de la app. */
addEventListener('install', () => skipWaiting());
addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch { }
  e.waitUntil(registration.showNotification(d.t || 'Lomo', { body: d.b || '¿Qué leemos hoy?', icon: `icono/gatos/${/^[a-z]+$/.test(d.g) ? d.g : 'tinta'}.png`, tag: 'lomo-leer', renotify: true, lang: 'es' }));
});
addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(v => { const c = v.find(x => x.url.startsWith(registration.scope) && !/\/(invitacion|legal|traer)\//.test(x.url)); return c ? c.focus() : clients.openWindow('./#inicio'); }));
});
