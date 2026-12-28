/* Hace docs/icono/gatos/: la cara de cada gatito para las notificaciones. Correr si cambian en arte.js: node scripts/gatos.js */
const { chromium } = require('@playwright/test'), path = require('path'), D = path.join(__dirname, '../docs');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 192, height: 192 } });
  await p.setContent('<style>body{margin:0;background:#1f4636;display:grid;place-items:center;height:100vh}svg{width:150px;margin-top:20px}</style><div></div>'); await p.addScriptTag({ path: D + '/arte.js' });
  for (const k of await p.evaluate(() => Object.keys(Arte.GATOS))) { await p.evaluate(k => document.querySelector('div').innerHTML = Arte.cara(k), k); await p.screenshot({ path: `${D}/icono/gatos/${k}.png` }); }
  await b.close();
})();
