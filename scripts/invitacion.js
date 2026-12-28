/* Hace las imágenes de docs/invitacion/ y los iconos de los instaladores.
   Para cambiar el logo: reemplazar docs/invitacion/icono.svg (cuadrado, con el fondo hasta el borde) y correr  npm run invitacion
   Con --iconos solo rehace los iconos y las tarjetas, sin las fotos de la app. Las fotos usan el librero de muestra. */
const { chromium } = require('@playwright/test'), QR = require('qrcode'), fs = require('fs'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const R = path.join(__dirname, '..'), D = path.join(R, 'docs/invitacion'), LINK = 'https://emmymc.github.io/lumo/invitacion/', PU = 8099, U = `http://127.0.0.1:${PU}/`;
const FONDO = fs.readFileSync(D + '/icono.svg', 'utf8').match(/fill="(#[0-9a-f]{6})"/i)[1]; // color de fondo del icono
(async () => {
  /* El código QR va dentro de la página */
  const qr = (await QR.toString(LINK, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#221a18', light: '#0000' } })).trim();
  const h = fs.readFileSync(D + '/index.html', 'utf8'); fs.writeFileSync(D + '/index.html', h.replace(/const QR = '.*';/, () => `const QR = '${qr.replace('<svg ', '<svg role="img" aria-label="Código QR de esta página" ')}';`));
  const srv = spawn(process.execPath, [path.join(R, 'tests/servir.js'), PU]);
  for (let i = 0; i < 50 && !await new Promise(r => http.get(U, x => { x.resume(); r(1); }).on('error', () => r(0))); i++) await new Promise(r => setTimeout(r, 100));
  const b = await chromium.launch(process.env.CHROME ? { channel: process.env.CHROME } : {});
  try {
    const p = await b.newPage(), svg = 'data:image/svg+xml;base64,' + fs.readFileSync(D + '/icono.svg').toString('base64');
    /* px: lado; k: cuánto ocupa el dibujo; r: esquinas redondas; el resto es fondo o transparente */
    const icono = async (f, px, { k = 1, r = 0, fondo = r ? 'transparent' : FONDO } = {}) => {
      fs.mkdirSync(path.dirname(f), { recursive: true }); await p.setViewportSize({ width: px, height: px });
      await p.setContent(`<style>body{margin:0;height:100vh;display:grid;place-items:center;background:${fondo}}img{width:${k * 100}%;border-radius:${r}%}</style><img src="${svg}">`);
      await p.evaluate(() => document.images[0].decode()); await p.screenshot({ path: f, omitBackground: true });
    };
    for (const n of [64, 180, 192, 256, 512]) await icono(`${D}/icono-${n}.png`, n);
    await icono(D + '/icono-maskable-512.png', 512, { k: .84 });
    await icono(R + '/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png', 432, { k: .72 });
    await icono(R + '/desktop/iconos/mac.png', 1024, { k: .805, r: 22.5 }); await icono(R + '/desktop/iconos/windows.png', 512, { r: 20 });
    const xml = R + '/android/app/src/main/res/values/colores.xml'; fs.mkdirSync(path.dirname(xml), { recursive: true });
    fs.writeFileSync(xml, `<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="fondo_icono">${FONDO}</color></resources>\n`);

    if (!process.argv.includes('--iconos')) for (const v of ['inicio', 'librero', 'comprar', 'notas', 'estadisticas']) {
      const c = await b.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 1.5, locale: 'es-DO', reducedMotion: 'reduce' }), q = await c.newPage();
      await q.clock.setFixedTime(new Date(new Date().getFullYear(), 9, 24, 20, 30));
      await q.route(/nube\.js/, r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(__dirname, 'muestra-librero.js'), 'utf8') }));
      await q.goto(U + '#' + v, { waitUntil: 'networkidle' }); await q.evaluate(() => document.fonts.ready); await q.waitForTimeout(400); await q.evaluate(() => scrollTo(0, 0)); await q.waitForTimeout(200);
      await q.screenshot({ path: `${D}/app-${v}.jpg`, type: 'jpeg', quality: 84, clip: { x: 0, y: 0, width: 390, height: 700 } }); await c.close();
    }

    /* Tarjeta con QR para mandar o imprimir, y la vista previa del enlace */
    const escena = k => `<div class="cen" style="--k:${k}"><div class="ani"></div><div class="gir" style="animation:none">${['dracula', 'emma', 'moby', 'esperanzas', 'franken', 'orgullo', '1984'].map((x, i) => `<div class="cov" style="--g:${i * 360 / 7}deg"><img src="portadas/${x}.jpg"></div>`).join('')}</div></div>`;
    const foto = async (f, w, hh, html, tipo) => {
      await p.setViewportSize({ width: w, height: hh }); await p.goto(U + 'invitacion/', { waitUntil: 'networkidle' });
      await p.evaluate(({ html }) => {
        document.documentElement.dataset.tema = 'claro'; const base = document.createElement('base'); base.href = '/'; document.head.prepend(base);
        const rug = document.querySelector('#rug').closest('svg').outerHTML; document.body.innerHTML = rug + html;
        document.body.insertAdjacentHTML('beforeend', '<style>body{margin:0;overflow:hidden}.esc .cen{top:var(--y)!important;left:var(--x)!important}.tj{position:relative;width:100vw;height:100vh;color:#f7eedd;display:block!important}.tj *{box-sizing:border-box}.tj h1,.tj p{margin:0;position:relative}.gg{position:absolute}.gg svg{display:block;width:100%}</style>');
        document.querySelector('.gg').innerHTML = Arte.gato({ pose: 'lee', hora: 'noche' });
      }, { html });
      await p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(i => i.decode())); }); await p.waitForTimeout(200);
      await p.screenshot({ path: f, ...(tipo ? { type: 'jpeg', quality: 88 } : {}) });
    };
    await foto(D + '/tarjeta.png', 1080, 1350, `<div class="esc tj" style="--x:50%;--y:415px">${escena(1.42)}<div class="gg" style="width:350px;left:365px;top:305px"></div>
      <div style="position:absolute;left:0;right:0;bottom:0;height:520px;background:#fffcf6;color:#221a18;display:grid;grid-template-columns:1fr 300px;gap:60px;align-items:center;padding:0 84px">
      <div><h1 style="font-size:118px;line-height:.94">Te invito<br>a Lomo</h1><p style="font-size:30px;line-height:1.4;margin-top:26px;color:#6d5d56">Un librero para lo que lees, lo que quieres comprar y las frases que quieres guardar.</p><p style="font-size:24px;margin-top:22px;font-weight:500;color:#5c0f1f">Gratis. iPhone, Android, Mac y Windows</p></div>
      <div style="text-align:center"><div style="width:300px;height:300px">${qr}</div><p style="font-size:22px;margin-top:22px;color:#6d5d56;line-height:1.35">Escanéalo con la cámara</p></div></div></div>`);
    await foto(D + '/vista-previa.jpg', 1200, 630, `<div class="esc tj" style="--x:850px;--y:315px">${escena(1.1)}<div class="gg" style="width:280px;left:710px;top:227px"></div>
      <div style="position:absolute;left:78px;top:0;height:630px;display:grid;align-content:center;justify-items:start"><img src="invitacion/icono-256.png" style="width:104px;border-radius:22.5%;box-shadow:0 0 0 2px #f7eedd2e"><h1 style="font-size:116px;line-height:.94;margin-top:32px">Te invito<br>a Lomo</h1><p style="font-size:27px;margin-top:24px">Gratis. iPhone, Android, Mac y Windows</p></div></div>`, 1);
  } finally { await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
