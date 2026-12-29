const { test, expect } = require('@playwright/test'), JSZip = require('jszip'), fs = require('fs'), path = require('path');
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
test('sin sesión la entrada no se cierra y no dice que es muestra', async ({ page }) => {
  await page.goto(U); await expect(page.locator('#dE')).toBeVisible(); await expect(page.locator('#eMuestra')).toBeHidden(); await expect(page.locator('[data-e=cierra]')).toBeHidden();
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await expect(page.locator('#dE')).toBeVisible();
});
test('cuenta, libro con portada, recargar, salir y volver', async ({ page }) => {
  const correo = await crea(page); await libro(page, 'Libro de prueba', path.join(__dirname, '../docs/portadas/emma.jpg'));
  const { localId, idToken } = await entra(correo);
  await expect.poll(async () => (await lee(`users/${localId}/libros`, idToken)).j.documents?.[0]?.fields.portada?.stringValue).toBeTruthy();
  await page.reload(); await page.goto(U + '#librero'); await expect(page.locator('.spine', { hasText: 'Libro de prueba' })).toBeVisible();
  await page.click('.spine[aria-label^="Libro de prueba"]'); await expect.poll(() => page.locator('#dL .cov img').first().evaluate(i => i.src.slice(0, 5) + (i.naturalWidth > 50))).toBe('blob:true');
  await page.waitForTimeout(600); await page.keyboard.press('Escape'); await expect(page.locator('#dL')).toBeHidden(); await page.goto(U + '#ajustes'); await expect(page.locator('#ajB')).toContainText(correo);
  await page.click('[data-a=salir]'); await expect(page.locator('#dE')).toBeVisible(); expect(await page.evaluate(() => (localStorage.lomo || '').includes('Misu'))).toBe(false);
  await page.click('[data-p=clave]'); await page.fill('#eCorreo', correo); await page.fill('#eClave', 'equivocada'); await page.click('#eIr'); await expect(page.locator('#eFalla')).toContainText('no coinciden');
  await page.fill('#eClave', CL); await page.click('#eIr'); await expect(page.locator('#dE')).toBeHidden(); await page.goto(U + '#librero'); await expect(page.locator('.spine', { hasText: 'Libro de prueba' })).toBeVisible();
});
test('EPUB grande: subir, recargar y leer igual', async ({ page }) => {
  await crea(page); const z = new JSZip(), largo = Array.from({ length: 20000 }, (_, i) => `<p>Renglón ${i} del cuento, con ñ y acentos: ${'página '.repeat(8)}</p>`).join('');
  z.file('mimetype', 'application/epub+zip'); z.file('META-INF/container.xml', '<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="c.opf" media-type="application/oebps-package+xml"/></rootfiles></container>');
  z.file('c.opf', '<package xmlns="http://www.idpf.org/2007/opf" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Cuento largo</dc:title><dc:creator>Alguien</dc:creator></metadata><manifest><item id="a" href="a.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/></spine></package>');
  z.file('a.xhtml', '<html xmlns="http://www.w3.org/1999/xhtml"><body><h1>Uno</h1><p>Había una vez un gatito lector.</p>' + largo + '</body></html>');
  await page.goto(U + '#librero'); await expect(page.locator('#subir')).toBeVisible(); await page.setInputFiles('#fArch', { name: 'cuento.epub', mimeType: 'application/epub+zip', buffer: await z.generateAsync({ type: 'nodebuffer' }) });
  await expect(page.locator('.spine', { hasText: 'Cuento largo' })).toBeVisible(); await page.waitForTimeout(500); await page.reload();
  await page.click('.spine[aria-label^="Cuento largo"]'); await page.click('#dL [data-a=leer]'); await expect(page.locator('#rStage')).toContainText('gatito lector', { timeout: 15000 });
});
test('archivo en pedazos llega idéntico y se borra completo', async ({ page }) => {
  const correo = await crea(page);
  const r = await page.evaluate(async () => { const u = new Uint8Array(3e6).map((_, i) => i * 31 % 251), a = await claude.use('assets'), { id } = await a.upload(new Blob([u]), { type: 'application/pdf' }), b = new Uint8Array(await (await Nube.leer(id)).arrayBuffer()); return { id, ok: b.length === u.length && b.every((x, i) => x === u[i]) }; });
  expect(r.ok).toBe(true); const { localId, idToken } = await entra(correo), p = `users/${localId}/archivos/${r.id}`;
  expect((await lee(p + '/partes', idToken)).j.documents.length).toBe(4);
  await page.evaluate(async id => (await claude.use('assets')).delete(id), r.id); expect((await lee(p, idToken)).s).toBe(404); expect((await lee(p + '/partes', idToken)).j.documents).toBeUndefined();
});
test('nadie ve los datos de otra persona', async ({ page }) => {
  const a = await crea(page), b = nuevo(); await libro(page, 'Privado');
  const x = await entra(a); await expect.poll(async () => (await lee(`users/${x.localId}/libros`, x.idToken)).j.documents?.length).toBe(1);
  await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: b, password: CL }) });
  const y = await entra(b); expect((await lee(`users/${x.localId}/libros`, y.idToken)).s).toBe(403); expect((await lee(`users/${x.localId}/libros`)).s).toBe(403);
});
test('entrar con enlace del correo', async ({ page }) => {
  const correo = nuevo(); await page.goto(U); await page.fill('#eCorreo', correo); await page.click('#eIr'); await expect(page.locator('#eForma h1')).toHaveText('Revisa tu correo'); await expect(page.locator('#eIr')).toHaveCount(0);
  const o = await codigo(correo, 'EMAIL_SIGNIN'); await page.goto(o.oobLink); await expect(page.locator('#eForma h1')).toHaveText('¿Cómo te llamas?'); expect(page.url()).not.toContain('oobCode');
  await page.fill('#eNombre', 'Leo'); await page.click('#eIr'); await page.click('#eIr'); await expect(page.locator('#dE')).toBeHidden(); await page.goto(U + '#ajustes'); await expect(page.locator('#ajB')).toContainText(correo);
});
test('enlace abierto en otro dispositivo pide el correo', async ({ page, browser }) => {
  const correo = nuevo(); await page.goto(U); await page.fill('#eCorreo', correo); await page.click('#eIr'); await expect(page.locator('#eForma h1')).toHaveText('Revisa tu correo');
  const p2 = await (await browser.newContext({ baseURL: 'http://127.0.0.1:8080' })).newPage(); await p2.goto((await codigo(correo, 'EMAIL_SIGNIN')).oobLink); await expect(p2.locator('#eFalla')).toContainText('Escribe tu correo otra vez');
  await p2.fill('#eCorreo', correo); await p2.click('#eIr'); await expect(p2.locator('#eForma h1')).toHaveText('¿Cómo te llamas?');
});
test('cambiar contraseña y borrar la cuenta con sus datos', async ({ page }) => {
  const correo = await crea(page); await libro(page, 'Se va', path.join(__dirname, '../docs/portadas/moby.jpg')); await page.goto(U + '#ajustes-clave');
  await page.fill('#cla_a', CL); await page.fill('#cla_n', 'otraclave9'); await page.fill('#cla_r', 'otraclave9'); await page.click('.cla button.b'); await expect(page.locator('#toast')).toContainText('Contraseña cambiada');
  const { localId } = await entra(correo, 'otraclave9'); expect(localId).toBeTruthy();
  await page.goto(U + '#ajustes-perfil'); await page.click('[data-a=bcta]'); await page.screenshot({ path: 'test-results/borrar.png' }); await page.fill('#bctaC', 'mala12345'); await page.click('[data-a=bctaS]'); await expect(page.locator('#bctaF')).toContainText('no es esa');
  await page.fill('#bctaC', 'otraclave9'); await page.click('[data-a=bctaS]'); await expect(page.locator('#dE')).toBeVisible();
  expect((await entra(correo, 'otraclave9')).error).toBeTruthy();
  for (const c of ['libros', 'ajustes', 'archivos']) expect((await lee(`users/${localId}/${c}`, 'owner')).j.documents).toBeUndefined();
});
test('traer los datos del Lomo anterior, sin pisar lo nuevo', async ({ page }) => {
  await page.goto('/traer/?emulador'); await expect(page.locator('#t')).toContainText('Primero entra');
  const correo = await crea(page), d = { lomo: 1, libros: { uno: { titulo: 'Libro traído', autor: 'X', estado: 'porleer', unidad: 'pct', color: 1, ts: 1, archivo: 'arch1', archivoTipo: 'epub', archivoBytes: 9, portada: 'foto1' } }, notas: {}, diario: {}, ajustes: { perfil: { color: 'bosque', gatoNombre: 'Viejo' }, orden: { porleer: ['uno'] } },
    archivos: { arch1: { tipo: 'application/json', b64: Buffer.from(JSON.stringify({ v: 1, caps: [{ t: 'Uno', h: '<p>Texto traído</p>' + '<p>relleno</p>'.repeat(90000) }], imgs: {} })).toString('base64') }, foto1: { tipo: 'image/jpeg', b64: fs.readFileSync(path.join(__dirname, '../docs/portadas/emma.jpg')).toString('base64') } } };
  if (process.env.PAQUETE) Object.assign(d, JSON.parse(fs.readFileSync(process.env.PAQUETE)));
  const n = Object.keys(d.libros).length, arch = { name: 'lomo-mis-libros.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(d)) };
  await page.goto('/traer/?emulador'); await page.setInputFiles('#f', arch); await expect(page.locator('#t')).toContainText(`Listo: ${n} libros`, { timeout: 15000 });
  await page.reload(); await expect(page.locator('#l')).toBeVisible(); await page.setInputFiles('#f', arch); await expect(page.locator('#t')).toContainText('ya estaban', { timeout: 15000 });
  const { localId, idToken } = await entra(correo), p = (await lee(`users/${localId}/ajustes/perfil`, idToken)).j.fields; expect(p.gatoNombre.stringValue).toBe('Misu'); expect(p.color.stringValue).toBe('bosque');
  await page.goto(U + '#librero'); await expect(page.locator('#v-librero .sl[data-bk]')).toHaveCount(n); await page.waitForTimeout(500); if (process.env.PAQUETE) await page.screenshot({ path: '/home/user/shots/traido.png' });
  const x = Object.values(d.libros).filter(b => b.archivo).pop(); await page.click(`.spine[aria-label^="${x.titulo}"]`); await page.waitForTimeout(500); await page.click('#dL [data-a=leer]'); await page.waitForFunction(() => { const s = document.getElementById('rStage'); return s.textContent.trim().length > 5 || [...s.querySelectorAll('img')].some(i => i.naturalWidth > 50); }, null, { timeout: 15000 });
  if (process.env.PAQUETE) { await page.waitForTimeout(1200); await page.screenshot({ path: '/home/user/shots/leido.png' }); }
});
test('el gatito no se mueve de su sitio al taparse los ojos', async ({ page }) => {
  const sitio = s => page.locator(s + ' svg').evaluate(v => { const r = v.getBoundingClientRect(); return [r.x, r.y + scrollY, r.width, r.height].map(Math.round).join(); });
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 800 }); await page.goto(U); await page.click('[data-p=crear]'); await page.focus('#eCorreo'); const a = await sitio('#eGatito');
    await page.focus('#eClave'); await expect(page.locator('#eGatito svg')).toHaveClass(/tapa/); expect(await sitio('#eGatito')).toBe(a);
    await page.click('[data-e=ver]'); await expect(page.locator('#eGatito svg')).toHaveClass(/espia/); expect(await sitio('#eGatito')).toBe(a);
    await page.click('[data-e=ver]'); await expect(page.locator('#eGatito svg')).toHaveClass(/tapa/); expect(await sitio('#eGatito')).toBe(a);
  }
});
test('la versión está al día y una página vieja se actualiza sola', async ({ page }) => {
  require('child_process').execFileSync('node', [path.join(__dirname, '../scripts/version.js'), '--revisa']);
  const v = fs.readFileSync(path.join(__dirname, '../docs/version.txt'), 'utf8').trim(), html = fs.readFileSync(path.join(__dirname, '../docs/index.html'), 'utf8'); let vistas = 0;
  await page.route(u => u.pathname === '/', r => r.fulfill({ contentType: 'text/html', body: ++vistas === 1 ? html.replaceAll(v, '0123456789').replace('</body>', '<i id="vieja"></i></body>') : html }));
  await page.goto(U); await expect.poll(() => vistas).toBe(2); await expect(page.locator('#dE')).toBeVisible(); await expect(page.locator('#vieja')).toHaveCount(0);
  expect(await page.locator('link[href^="estilos.css"]').getAttribute('href')).toBe('estilos.css?v=' + v); await page.waitForTimeout(800); expect(vistas).toBe(2);
});
test('olvidé mi contraseña: cambiarla y volver a iniciar sesión', async ({ page }) => {
  const correo = await crea(page); await page.goto(U + '#ajustes'); await page.click('[data-a=salir]'); await page.click('[data-p=clave]'); await page.click('[data-p=olvido]'); await page.fill('#eCorreo', correo); await page.click('#eIr');
  await expect(page.locator('#eForma h1')).toHaveText('Revisa tu correo'); await expect(page.locator('#eIr')).toHaveText('Iniciar sesión'); if (process.env.FOTO) await page.screenshot({ path: process.env.FOTO });
  const o = await codigo(correo, 'PASSWORD_RESET'), seguir = new URL(o.oobLink).searchParams.get('continueUrl'); expect(seguir).toContain('clave'); await fetch(o.oobLink + '&newPassword=nuevaclave7');
  await page.click('#eIr'); await expect(page.locator('#eCorreo')).toHaveValue(correo); await page.fill('#eClave', 'nuevaclave7'); await page.click('#eIr'); await expect(page.locator('#dE')).toBeHidden();
  await page.goto(U + '#ajustes'); await page.click('[data-a=salir]'); await expect(page.locator('#dE')).toBeVisible();
  await page.goto(seguir); await expect(page.locator('#eClave')).toBeVisible(); expect(page.url()).not.toContain('clave');
});
test('recordatorios: horas distintas por día y varias en un mismo día', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const correo = await crea(page); await page.goto(U + '#ajustes-avisos'); await page.click('[data-k=avisar]');
  const dia = d => page.locator('.hrs').nth(d), horas = d => dia(d).locator('input').evaluateAll(x => x.map(i => i.value));
  expect(await horas(6)).toEqual(['21:00']);
  await dia(0).locator('input').fill('07:30'); await page.click('#hrM0'); expect(await horas(0)).toEqual(['07:30', '21:00']); expect(await horas(1)).toEqual(['21:00']);
  await dia(3).locator('[data-a=hrX]').click(); await expect(dia(3)).toContainText('Sin aviso'); await page.click('#hrM3'); expect(await horas(3)).toEqual(['21:00']);
  await dia(1).locator('[data-a=hrX]').click(); await page.click('#hrM1'); expect(await horas(1)).toEqual(['07:30', '21:00']);
  await page.click('#hr_1_0'); await page.fill('#hr_1_0', '22:15'); await page.locator('.ajp h2').click(); await expect.poll(() => horas(1)).toEqual(['21:00', '22:15']);
  await dia(1).locator('[data-a=hrX]').first().click(); expect(await horas(1)).toEqual(['22:15']);
  const { localId, idToken } = await entra(correo), nube = async () => (await lee(`users/${localId}/ajustes/perfil`, idToken)).j.fields?.avisoHoras?.mapValue.fields;
  await expect.poll(async () => (await nube())?.[1].arrayValue.values?.map(v => v.stringValue)).toEqual(['22:15']); expect(Object.keys(await nube())).toHaveLength(7);
  await page.reload(); await expect.poll(() => horas(0)).toEqual(['07:30', '21:00']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  for (let d = 0; d < 7; d++) while (d < 6 && await dia(d).locator('[data-a=hrX]').count()) await dia(d).locator('[data-a=hrX]').first().click();
  await dia(6).locator('[data-a=hrX]').click(); expect(await horas(6)).toEqual(['21:00']);
});
test('recordatorios: respeta la hora y los días guardados antes', async ({ page }) => {
  await crea(page); await page.goto(U + '#ajustes-avisos');
  await page.evaluate(() => firebase.firestore().doc(`users/${firebase.auth().currentUser.uid}/ajustes/perfil`).update({ avisar: true, avisoHora: '20:00', avisoDias: [1, 4] })); await expect(page.locator('.hrs')).toHaveCount(7);
  expect(await page.locator('.hrs').evaluateAll(x => x.map(r => [...r.querySelectorAll('input')].map(i => i.value).join()))).toEqual(['', '20:00', '', '', '20:00', '', '']);
});
test.describe('en el teléfono', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('los gatitos reaccionan al toque aunque no llegue el clic, como en Safari del iPhone', async ({ page }) => {
    await page.addInitScript(() => addEventListener('click', e => { if (e.target.closest?.('.gt')) e.stopImmediatePropagation(); }, true));
    await crea(page);
    for (const [v, s] of [['inicio', '#gatoC .gt'], ['librero', '#v-librero .gt'], ['comprar', '.gt.bolsa'], ['notas', '.gt.cuaderno']]) {
      await page.goto(U + '#' + v); const g = page.locator(s).first(); await expect(g).toBeVisible(); await expect(g).not.toHaveClass(/oye/);
      await g.tap(); await expect(g).toHaveClass(/oye/); await expect(g).not.toHaveClass(/oye/, { timeout: 4000 });
    }
    const g = page.locator('.gt.cuaderno'), q = await g.boundingBox(), x = q.x + q.width / 2, y = q.y + q.height / 2, c = await page.context().newCDPSession(page), t = (type, dy) => c.send('Input.dispatchTouchEvent', { type, touchPoints: dy === undefined ? [] : [{ x, y: y - dy }] });
    await t('touchStart', 0); for (const d of [10, 30, 60]) await t('touchMove', d); await t('touchEnd'); await page.waitForTimeout(150); await expect(g).not.toHaveClass(/oye/);
  });
});
test('un ajuste cambiado antes de que lleguen los datos no borra los demás', async ({ page }) => {
  const correo = await crea(page), { localId, idToken } = await entra(correo), nube = async () => (await lee(`users/${localId}/ajustes/perfil`, idToken)).j.fields || {};
  await expect.poll(async () => (await nube()).gatoNombre?.stringValue).toBe('Misu');
  /* Los datos tardan: la app se dibuja con lo guardado en el aparato */
  await page.route(/nube\.js/, async r => { const x = await r.fetch(); r.fulfill({ response: x, body: (await x.text()).replace('onSnapshot: (ok, mal) =>', 'onSnapshot: (ok, mal) => window.sueltaDatos ? 0 : (window.esperan ||= []).push(() =>').replace('if (!saliendo) mal(e); }) })', 'if (!saliendo) mal(e); })) })') }); });
  await page.goto('/?emulador&lento#ajustes-avisos'); await page.waitForFunction(() => window.esperan?.length === 4); await page.click('[data-k=avisar]'); await expect(page.locator('.hrs')).toHaveCount(7);
  await page.evaluate(() => esperan.forEach(f => f())); await expect.poll(async () => (await nube()).avisar?.booleanValue).toBe(true);
  expect((await nube()).gatoNombre?.stringValue).toBe('Misu'); expect((await nube()).nombre?.stringValue).toBe('Ana'); await expect(page.locator('.hrs')).toHaveCount(7);
});
