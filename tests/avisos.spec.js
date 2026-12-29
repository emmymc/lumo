const { test, expect } = require('@playwright/test'), fs = require('fs'), path = require('path');
const AUTH = 'http://127.0.0.1:9099', FS = 'http://127.0.0.1:8081/v1/projects/demo-lomo/databases/(default)/documents', U = '/?emulador';
const nuevo = () => `p${Date.now()}${Math.random().toString(36).slice(2, 7)}@prueba.test`, CL = 'secreta123', nm = f => fs.readFileSync(path.join(__dirname, '../node_modules', f));
const entra = async (correo, c = CL) => (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: correo, password: c, returnSecureToken: true }) })).json();
const lee = async (r, t) => { const x = await fetch(`${FS}/${r}`, { headers: t ? { authorization: 'Bearer ' + t } : {} }); return { s: x.status, j: await x.json() }; };
const codigo = async (correo, tipo) => { const { oobCodes } = await (await fetch(`${AUTH}/emulator/v1/projects/demo-lomo/oobCodes`)).json(); return oobCodes.filter(o => o.email === correo && o.requestType === tipo).pop(); };
test.beforeEach(async ({ page }) => {
  page.errores = []; page.on('pageerror', e => page.errores.push(e.message));
  await page.route(/cdnjs|jsdelivr/, r => { const u = r.request().url(); r.fulfill({ contentType: 'text/javascript', body: nm(/jszip/.test(u) ? 'jszip/dist/jszip.min.js' : /worker/.test(u) ? 'pdfjs-dist/build/pdf.worker.min.js' : /pdf\.min/.test(u) ? 'pdfjs-dist/build/pdf.min.js' : 'dompurify/dist/purify.min.js') }); });
  await page.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
});
test.afterEach(async ({ page }) => expect(page.errores).toEqual([]));
async function crea(page, correo = nuevo()) {
  await page.goto(U); await page.click('[data-p=crear]'); await page.fill('#eCorreo', correo); await page.fill('#eClave', CL); await page.click('#eIr');
  await page.fill('#eNombre', 'Ana'); await page.click('#eIr'); await page.click('[data-e=gato][data-v=canela]'); await page.fill('#eGato', 'Misu'); await page.click('#eIr');
  await expect(page.locator('#dE')).toBeHidden(); await page.waitForFunction(() => (localStorage.lomo || '').includes('Misu')); return correo;
}
async function libro(page, titulo, foto) {
  await page.click('#btnNuevo'); await page.fill('#ftitulo', titulo); if (foto) await page.setInputFiles('#ffoto', foto);
  await page.locator('#dF button', { hasText: 'Guardar' }).first().click(); await expect(page.locator('#dF')).toBeHidden();
}
test.use({ channel: 'chromium' }); // el Chromium reducido de las pruebas no da permiso de notificaciones
/* Aparato que puede recibir avisos, con el que los envía de mentira */
async function conAvisos(page, context) {
  const pide = []; await context.grantPermissions(['notifications']);
  await page.addInitScript(() => { let s = null; const hace = () => ({ endpoint: 'https://fcm.googleapis.com/x', options: {}, toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'P', auth: 'A' } }), unsubscribe: async () => { s = null; delete localStorage.pruebaSub; return true; } }); if (localStorage.pruebaSub) s = hace(); PushManager.prototype.getSubscription = async () => s; PushManager.prototype.subscribe = async () => { localStorage.pruebaSub = 1; return s = hace(); }; });
  await page.route(/firebase-config\.js/, async r => { const x = await r.fetch(); r.fulfill({ response: x, body: (await x.text()).replace(/AVISOS_URL = .*;/, "AVISOS_URL = 'https://avisos.test';") }); });
  await page.route('https://avisos.test/**', r => { const q = r.request(); if (q.method() === 'POST') pide.push({ ruta: new URL(q.url()).pathname, d: JSON.parse(q.postData()) }); r.fulfill({ headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json: { ok: true, clave: 'BAAA' } }); });
  return pide;
}
test('avisos: activarlos en un aparato, cambiar horas, probar y quitar al salir', async ({ page, context }) => {
  const pide = await conAvisos(page, context); await crea(page); await libro(page, 'Rayuela'); await page.goto(U + '#ajustes-avisos'); await page.click('[data-k=avisar]');
  await page.click('[data-a=avOn]'); await expect(page.locator('.avE')).toContainText('Este aparato recibe los avisos');
  const g = pide.find(x => x.ruta === '/guardar').d; expect(g).toMatchObject({ gato: 'Misu', pelaje: 'canela', aparato: { endpoint: 'https://fcm.googleapis.com/x', p256dh: 'P', auth: 'A' } }); expect(g.horas).toEqual(Array(7).fill(['21:00'])); expect(g.token.split('.')).toHaveLength(3); expect(g.aparato.zona).toBeTruthy();
  await page.fill('#hr_2_0', '06:45'); await expect.poll(() => pide.at(-1).d.horas?.[2]).toEqual(['06:45']);
  await page.click('[data-a=avPr]'); await expect.poll(() => pide.at(-1).ruta).toBe('/prueba'); await expect(page.locator('#toast')).toContainText('Enviado');
  await page.reload(); await expect(page.locator('.avE')).toContainText('Este aparato recibe los avisos');
  await page.click('[data-k=avisar]'); await expect.poll(() => pide.at(-1).d.horas).toEqual(Array(7).fill([]));
  await page.goto(U + '#ajustes'); await page.click('[data-a=salir]'); await expect(page.locator('#dE')).toBeVisible(); expect(pide.at(-1)).toEqual({ ruta: '/quitar', d: { endpoint: 'https://fcm.googleapis.com/x' } });
});
test('avisos: borrar la cuenta borra también lo guardado para avisar', async ({ page, context }) => {
  const pide = await conAvisos(page, context); await crea(page); await page.goto(U + '#ajustes-avisos'); await page.click('[data-k=avisar]'); await page.click('[data-a=avOn]'); await expect(page.locator('.avE')).toContainText('Este aparato recibe');
  await page.goto(U + '#ajustes-perfil'); await page.click('[data-a=bcta]'); await page.fill('#bctaC', CL); await page.click('[data-a=bctaS]'); await expect(page.locator('#dE')).toBeVisible(); expect(pide.at(-1).ruta).toBe('/borrar');
});
test('avisos: la notificación llega con el gatito y el texto', async ({ page, context }) => {
  await conAvisos(page, context); await page.goto(U); const cdp = await context.newCDPSession(page); let reg; cdp.on('ServiceWorker.workerRegistrationUpdated', e => reg = e.registrations[0]?.registrationId || reg);
  await cdp.send('ServiceWorker.enable'); await page.evaluate(() => navigator.serviceWorker.ready); await expect.poll(() => reg).toBeTruthy();
  /* Bajo carga Chromium puede perder el primer envío: se repite; como llevan la misma etiqueta, solo queda uno */
  await expect.poll(async () => { await cdp.send('ServiceWorker.deliverPushMessage', { origin: 'http://127.0.0.1:8080', registrationId: reg, data: JSON.stringify({ t: 'Noah', b: '1984 te está esperando.', g: 'humo' }) }); await page.waitForTimeout(300); return page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map(n => [n.title, n.body, new URL(n.icon).pathname])); }, { timeout: 15000 }).toEqual([['Noah', '1984 te está esperando.', '/icono/gatos/humo.png']]);
  expect(fs.existsSync(path.join(__dirname, '../docs/icono/gatos/humo.png'))).toBe(true);
});
test('avisos: un envío lento de horas no vuelve a apuntar el aparato al salir o borrar', async ({ page, context }) => {
  const pide = await conAvisos(page, context); await crea(page); await page.goto(U + '#ajustes-avisos'); await page.click('[data-k=avisar]'); await page.click('[data-a=avOn]'); await expect(page.locator('.avE')).toContainText('Este aparato recibe');
  const orden = []; let salio; const sale = new Promise(r => salio = r);
  await page.route('https://avisos.test/**', async r => { const ruta = new URL(r.request().url()).pathname; if (ruta === '/guardar') { salio(); await new Promise(x => setTimeout(x, 1500)); } orden.push(ruta); await r.fallback(); });
  await page.fill('#hr_2_0', '06:45'); await sale; await page.click('[data-a=avNo]'); await expect.poll(() => orden.at(-1)).toBe('/quitar'); await page.waitForTimeout(2500); expect(orden).toEqual(['/guardar', '/quitar']);
});
