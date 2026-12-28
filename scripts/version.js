/* Pone la versión en los enlaces a los .js y .css para que nadie se quede con archivos viejos guardados en el navegador.
   Correr antes de cada subida: npm run version. Con --revisa solo dice si falta. */
const fs = require('fs'), path = require('path'), { createHash } = require('crypto');
const D = path.join(__dirname, '../docs'), F = ['index.html', 'traer/index.html'], lee = f => fs.readFileSync(path.join(D, f), 'utf8');
const limpio = s => s.replace(/(\.(?:js|css))\?v=[0-9a-f]+"/g, '$1"').replace(/const V = '[0-9a-f]*'/, "const V = ''");
const h = createHash('sha256');
for (const f of [...fs.readdirSync(D).filter(f => /\.(js|css)$/.test(f)), ...fs.readdirSync(D + '/vendor').map(f => 'vendor/' + f), ...F].sort()) h.update(f + '\0' + limpio(lee(f)) + '\0');
const v = h.digest('hex').slice(0, 10), nuevo = {};
for (const f of F) nuevo[f] = limpio(lee(f)).replace(/((?:src|href)="(?!https?:)[^"]+\.(?:js|css))"/g, `$1?v=${v}"`).replace("const V = ''", `const V = '${v}'`);
nuevo['version.txt'] = v + '\n';
const mal = Object.keys(nuevo).filter(f => !fs.existsSync(path.join(D, f)) || lee(f) !== nuevo[f]);
if (process.argv.includes('--revisa')) { if (mal.length) { console.error('Falta correr npm run version'); process.exit(1); } }
else { for (const f of mal) fs.writeFileSync(path.join(D, f), nuevo[f]); console.log(v); }
