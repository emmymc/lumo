/* Arte de Lomo: portadas ilustradas, el gatito y las imágenes para compartir. */
window.Arte = (() => {
  const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

  /* Ocho tintas: fondo, texto y tres colores para el dibujo */
  const TINTAS = [
    { c: '#c33a22', t: '#f7ead7', a: '#1a1416', b: '#f7ead7', d: '#f0b27a' },
    { c: '#d6e3e5', t: '#17324a', a: '#17324a', b: '#2f6079', d: '#ef7a5a' },
    { c: '#f0d694', t: '#5f2032', a: '#d8623f', b: '#e88a6a', d: '#5f2032' },
    { c: '#efc3bf', t: '#651828', a: '#651828', b: '#2f4a3c', d: '#fcefe6' },
    { c: '#1c1517', t: '#f5eadd', a: '#b3202c', b: '#57343a', d: '#f0d694' },
    { c: '#651828', t: '#fce8df', a: '#efc3bf', b: '#dd7a33', d: '#f7d9a0' },
    { c: '#f1ece2', t: '#1f1917', a: '#1f1917', b: '#c9bda9', d: '#a9293a' },
    { c: '#1f4a3a', t: '#f2e2c4', a: '#ef8a3c', b: '#17392d', d: '#f2e2c4' }
  ];
  const PAL = TINTAS.map(x => [x.c, x.t]);

  /* Portadas dibujadas para libros conocidos */
  const CAT = [
    [/ensayo sobre la ceguera/, 'ceguera', 6], [/^1984\b/, '1984', 0], [/orgullo y prejuicio/, 'orgullo', 3], [/grandes esperanzas/, 'esperanzas', 7],
    [/^moby[ -]dick/, 'moby', 1], [/^dracula/, 'dracula', 4], [/^frankenstein/, 'franken', 2], [/^emma$/, 'emma', 2]
  ];
  const conocida = b => { const n = norm(b.titulo); return CAT.find(([r]) => r.test(n)); };
  const tinta = b => { const k = !b.portada || b.ilus ? conocida(b) : null; return k && !b.dis ? k[2] : (Number.isInteger(b.color) ? b.color : hash(b.titulo)) % 8; };
  const colores = b => PAL[tinta(b)] || PAL[0];

  const LETRAS = [['"Instrument Serif"', 400, 'normal', -.01], ['"DM Serif Display"', 400, 'normal', -.01], ['Urbanist', 800, 'normal', -.02], ['"Instrument Serif"', 400, 'italic', -.02]];
  const letra = b => LETRAS[hash(b.titulo + (b.dis || 0)) % 4];

  const anillos = (x, y, n, r0, p, c, w) => Array.from({ length: n }, (_, i) => `<circle cx="${x}" cy="${y}" r="${r0 + i * p}" fill="none" stroke="${c}" stroke-width="${Math.max(1.5, w - i * w / n).toFixed(1)}" opacity="${Math.max(.12, 1 - i / n).toFixed(2)}"/>`).join('');
  const DIB = [
    p => anillos(300, 640, 9, 62, 40, p.a, 10) + `<circle cx="300" cy="640" r="40" fill="${p.d}"/>`,
    p => `<path d="M20 640a280 280 0 0 1 560 0z" fill="${p.a}"/><path d="M20 640a280 280 0 0 0 560 0z" fill="${p.b}"/><circle cx="300" cy="640" r="140" fill="${p.d}"/><path d="M160 640a140 140 0 0 1 280 0z" fill="${p.c}"/><circle cx="300" cy="640" r="52" fill="${p.a}"/>`,
    p => Array.from({ length: 12 }, (_, i) => `<path d="M300 650C250 560 262 460 300 410c38 50 50 150 0 240z" fill="${i % 2 ? p.a : p.b}" transform="rotate(${i * 30} 300 650)"/>`).join('') + `<circle cx="300" cy="650" r="56" fill="${p.d}"/><circle cx="300" cy="650" r="24" fill="${p.c}"/>`,
    p => `<circle cx="410" cy="500" r="92" fill="${p.d}"/><path d="M0 640q75-46 150 0t150 0 150 0 150 0v260H0z" fill="${p.b}"/><path d="M0 730q75-46 150 0t150 0 150 0 150 0v170H0z" fill="${p.a}"/>`,
    p => `<circle cx="300" cy="560" r="170" fill="${p.a}"/><path d="M0 800L90 690v-70h30v44l60-50 70 58v-110h34v130l80 60 80-66v-90h32v62l70 58v174H0z" fill="${p.b}"/>`,
    p => [[190, 1, p.a, p.d], [410, -1, p.b, p.a]].map(([x, f, k, q]) => `<g transform="translate(${x} 0) scale(${f} 1)"><path d="M0 930C14 800-60 700-14 520" fill="none" stroke="${k}" stroke-width="10" stroke-linecap="round"/>${[[840, -34, 84], [760, 214, 84], [680, -30, 74], [600, 208, 62]].map(([y, a, l]) => `<path transform="translate(${y > 780 ? -4 : -28} ${y}) rotate(${a})" d="M0 0C${l * .35} ${-l * .36} ${l * .8} ${-l * .3} ${l} 0C${l * .7} ${l * .24} ${l * .3} ${l * .2} 0 0z" fill="${k}"/>`).join('')}${Array.from({ length: 6 }, (_, i) => `<ellipse cx="-14" cy="450" rx="25" ry="54" fill="${q}" transform="rotate(${i * 60} -14 494)"/>`).join('')}<circle cx="-14" cy="494" r="22" fill="${p.c}"/></g>`).join(''),
    p => Array.from({ length: 13 }, (_, i) => `<rect x="0" y="${440 + i * 36}" width="600" height="${(25 - i * 1.6).toFixed(1)}" fill="${p.a}"/>`).join('') + `<circle cx="300" cy="650" r="118" fill="${p.c}"/><circle cx="300" cy="650" r="98" fill="${p.d}"/>`,
    p => `<path d="M150 900V600a150 150 0 0 1 300 0v300z" fill="${p.a}"/><path d="M178 900V604a122 122 0 0 1 244 0v296z" fill="${p.b}"/><circle cx="336" cy="590" r="42" fill="${p.d}"/><path d="M178 800q62-60 122-8t122-20v128H178z" fill="${p.a}"/>`,
    p => `<path d="M-20 900L180 520l110 200 90-130 240 310z" fill="${p.b}"/><path d="M180 520l54 98-40-10-26 30-28-34-14 12z" fill="${p.d}"/><path d="M-20 900l150-170 130 110 120-90 240 150z" fill="${p.a}"/>`,
    p => [0, 1, 2].map(i => `<path d="M300 ${400 + i * 168}a84 84 0 0 1 0 168z" fill="${[p.a, p.d, p.b][i]}"/><path d="M300 ${400 + i * 168}a84 84 0 0 0 0 168z" fill="${[p.b, p.a, p.d][i]}"/>`).join('')
  ];
  const memo = new Map;
  function dibujo(b) {
    const i = tinta(b), m = (hash(b.titulo) >>> 3) + (b.dis || 0), k = i + '-' + m % DIB.length; if (memo.has(k)) return memo.get(k);
    const p = TINTAS[i], s = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600" viewBox="0 0 600 900"><defs><filter id="r" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="3" seed="${m % 40}"/><feDisplacementMap in="SourceGraphic" scale="5"/></filter><filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 .1 0 0 0 0 .06 0 0 0 0 .05 .8 .8 0 0 -.62"/></filter></defs><rect width="600" height="900" fill="${p.c}"/><g filter="url(#r)">${DIB[m % DIB.length](p)}</g><rect width="600" height="900" filter="url(#g)" opacity=".2"/></svg>`;
    const u = 'data:image/svg+xml,' + encodeURIComponent(s); memo.set(k, u); return u;
  }
  const foto = b => b.portada && !b.ilus ? (window.Nube ? Nube.foto(b.portada) : null) : !b.dis && conocida(b) ? `portadas/${conocida(b)[1]}.jpg` : null;
  const tam = t => { const n = String(t).length, w = Math.max(...String(t).split(/\s+/).map(x => x.length), 1); return Math.min(n <= 8 ? 27 : n <= 16 ? 21 : n <= 34 ? 16 : 12, 158 / w).toFixed(1); };

  /* ---------- El gatito ---------- */
  const N = '#191517', C = '#f7eedd', RAY = 'var(--raya,#6b5f5c)', P = 'var(--pel,#191517)', PA = 'var(--pata,var(--pel,#191517))', OJ = 'var(--ojo,#f7eedd)';
  /* Pelajes: pelo, rayas, ojos, hocico, patas, máscara y orejas */
  const GATOS = {
    tinta: { n: 'Negro', pel: '#191517', raya: '#6b5f5c' },
    esmoquin: { n: 'Esmoquin', pel: '#191517', raya: '#6b5f5c', hoc: '#f7eedd', pata: '#f7eedd' },
    canela: { n: 'Naranja', pel: '#d8823c', raya: '#9c4a17', ojo: '#fff6e4', hoc: '#f6dcb8', pata: '#f6dcb8', cej: '#5a2a0e' },
    humo: { n: 'Gris', pel: '#6c727c', raya: '#434852' },
    nieve: { n: 'Blanco', pel: '#f4ebdd', raya: '#c9b397', ojo: '#a9cba6', cej: '#8d7355' },
    siames: { n: 'Siamés', pel: '#e9d8bf', raya: '#9b7a5e', ojo: '#a8d3e6', pata: '#50362b', mas: '#50362b', ore: '#50362b' }
  };
  const pelo = k => { const g = GATOS[k] || GATOS.tinta; return ['pel', 'raya', 'ojo', 'hoc', 'pata', 'mas', 'ore', 'cej'].map(x => g[x] ? `--${x}:${g[x]}` : `--${x}:initial`).join(';'); };
  const raya = d => `<path d="${d}" fill="none" stroke="${RAY}" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>`;
  function cabeza(ojos) {
    const o = ojos === 'duerme' ? `<g fill="none" stroke="var(--cej,${C})" stroke-width="5" stroke-linecap="round"><path d="M178 128q16 13 32 0"/><path class="ce" d="M234 128q16 13 32 0"/></g><g class="ab" opacity="0"><ellipse cx="250" cy="126" rx="22" ry="19" fill="${OJ}"/><ellipse cx="247" cy="127" rx="9" ry="14" fill="${N}"/><circle cx="251" cy="120" r="3.800" fill="#fff"/></g>` :
      `<g class="oj"><ellipse cx="194" cy="124" rx="23" ry="21" fill="${OJ}"/><ellipse cx="250" cy="124" rx="23" ry="21" fill="${OJ}"/>` + (ojos === 'lee' ? `<g class="pu"><ellipse cx="197" cy="133" rx="10" ry="12" fill="${N}"/><ellipse cx="247" cy="133" rx="10" ry="12" fill="${N}"/><circle cx="200" cy="128" r="3.4" fill="#fff"/><circle cx="250" cy="128" r="3.4" fill="#fff"/></g><path class="pa" d="M169 120c4-24 46-26 50-2-14-9-36-8-50 2zM225 118c4-24 46-22 50 2-14-10-36-11-50-2z" fill="var(--mas,var(--pel,#191517))"/></g>` : `<g class="pu"><ellipse cx="194" cy="126" rx="10" ry="15" fill="${N}"/><ellipse cx="250" cy="126" rx="10" ry="15" fill="${N}"/><circle cx="198" cy="119" r="3.800" fill="#fff"/><circle cx="254" cy="119" r="3.800" fill="#fff"/></g></g>`);
    return `<path d="M150 154c-15-52-14-104-4-128 3-9 12-9 19-3l32 30c16-5 34-5 50 0l32-30c7-6 16-6 19 3 10 24 11 76-4 128-13 35-41 49-72 49s-59-14-72-49z" fill="${P}"/><path d="M146 26c3-9 12-9 19-3l32 30c-18 8-34 24-46 50-6-28-7-56-5-77zM298 26c-3-9-12-9-19-3l-32 30c18 8 34 24 46 50 6-28 7-56 5-77z" fill="var(--ore,none)"/><path d="M222 82c-38 0-60 24-58 56 2 38 26 58 58 58s56-20 58-58c2-32-20-56-58-56z" fill="var(--mas,none)"/><path d="M222 140c-8 7-36 10-36 30 0 19 17 29 36 29s36-10 36-29c0-20-28-23-36-30z" fill="var(--hoc,none)"/><path d="M155 41l25 23-23 19zM289 41l-25 23 23 19z" fill="#e89a92"/>${raya('M205 60v18M214 56v21M222 58v17M230 56v21M239 60v18M160 118l12 26M168 108l10 24M276 144l12-26M268 132l10-24')}${o}<path d="M215 152h14l-7 8z" fill="#e89a92"/><path d="M138 142q-22-3-40 2M140 156q-20 3-36 12M306 142q22-3 40 2M304 156q20 3 36 12" fill="none" stroke="${C}" stroke-width="2" stroke-linecap="round" opacity=".75"/>`;
  }
  const libro = (x, y, w, h, c, l) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${c}"/><path d="M${x + 14} ${y}h7v${h}h-7zM${x + 26} ${y}h3v${h}h-3z" fill="${l}"/><path d="M${x + w - 12} ${y + 4}h12v${h - 8}h-12z" fill="#0003"/>`;
  function momento(d = new Date()) { const h = d.getHours(); return h < 5 || h >= 23 ? 'madrugada' : h < 12 ? 'manana' : h < 18 ? 'tarde' : 'noche'; }
  function gato({ hora = momento(), pose = 'mira' } = {}) {
    const osc = hora === 'noche' || hora === 'madrugada', cielo = { manana: '#f3cf9b', tarde: '#eda06a', noche: '#182a42', madrugada: '#101b2c' }[hora];
    const astro = osc ? `<path d="M322 46a30 30 0 1 0 24 48 36 36 0 0 1-24-48z" fill="#f7e3b0"/>${[[118, 60], [150, 34], [262, 28], [128, 112], [358, 128]].map(([x, y]) => `<path d="M${x} ${y - 6}l1.800 4.200 4.200 1.800-4.200 1.800-1.800 4.200-1.800-4.200-4.200-1.800 4.200-1.800z" fill="#f7e3b0"/>`).join('')}` : hora === 'manana' ? `<circle cx="336" cy="150" r="40" fill="#e4672a"/>` : `<circle cx="326" cy="86" r="44" fill="#f8dfa8"/>`;
    const cerro = `<path d="M84 214q70-62 150-22t142-30v120H84z" fill="${osc ? '#22394f' : hora === 'manana' ? '#d99a63' : '#c96a3f'}"/>`;
    const taza = `<g><path d="M384 226h50v32a14 14 0 0 1-14 14h-22a14 14 0 0 1-14-14z" fill="#e4672a"/><path d="M434 236c20-3 20 24 0 22" fill="none" stroke="#e4672a" stroke-width="7"/>${hora === 'manana' || hora === 'tarde' ? '<path class="vapor" d="M400 216c-7-10 7-14 0-25M418 216c-7-10 7-14 0-25" stroke="#f7eedd" stroke-width="4" fill="none" stroke-linecap="round"/>' : ''}</g>`;
    const planta = `<path d="M20 232h46l-7 40H27z" fill="#f0d694"/><path d="M42 234C40 196 26 180 14 172M43 232c2-44 14-62 26-70M43 230c-4-50-6-72-2-92" fill="none" stroke="#8fae7c" stroke-width="5" stroke-linecap="round"/><path d="M14 172c-14-2-18-16-14-26 14 2 20 12 14 26zM69 162c0-16 10-24 22-24 2 14-6 26-22 24zM41 138c-10-10-8-26 2-34 10 10 9 26-2 34zM30 196c-14 2-22-6-24-18 14-2 24 4 24 18zM56 190c10-10 24-10 32-2-8 12-22 12-32 2z" fill="#a9c594"/>`;
    const luz = osc && pose !== 'duerme' ? '<defs><radialGradient id="halo"><stop offset="0" stop-color="#f8c870" stop-opacity=".5"/><stop offset="1" stop-color="#f8c870" stop-opacity="0"/></radialGradient></defs><circle cx="408" cy="180" r="92" fill="url(#halo)"/>' : '';
    const vela = osc ? `<path d="M397 204h22v58h-22z" fill="${C}"/><path d="M380 260h56l-6 12h-44z" fill="#e4672a"/><path d="M434 262c14-4 16 10 2 10" fill="none" stroke="#e4672a" stroke-width="5"/>${pose === 'duerme' ? '' : '<path class="llama" d="M408 172c10 12 9 24 0 26-9-2-10-14 0-26z" fill="#f8a93c"/>'}` : '';
    let g;
    if (pose === 'duerme') g = libro(120, 238, 214, 34, '#c33a22', '#f7ead7') + libro(134, 206, 188, 32, '#f0d694', '#5f2032') + `<path d="M150 206c-20-52 26-88 88-84 60 2 98 34 90 84z" fill="${P}"/>${raya('M216 134c12 8 18 20 18 34M246 130c11 8 17 20 16 34M276 138c9 8 14 18 13 31')}<g class="ca"><g transform="translate(24 92) scale(.72)">${cabeza('duerme')}</g></g><path class="co" d="M318 190c34 4 42 28 30 50-8 14 2 22 14 16" fill="none" stroke="${P}" stroke-width="17" stroke-linecap="round"/><path class="zeta" d="M176 78h16l-16 20h16M204 48h12l-12 15h12" fill="none" stroke="${C}" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>`;
    else {
      const cuerpo = `<path d="M118 272c-10-74 32-122 104-122s114 48 104 122z" fill="${P}"/><path class="co" d="M318 238c44 6 60-26 46-60" fill="none" stroke="${P}" stroke-width="18" stroke-linecap="round"/>`;
      const brazo = (x0, x, m) => `<path d="M${x0} 276C${x0 - 6 * m} 226 ${x - 34 * m} 176 ${x} 132" fill="none" stroke="${RAY}" stroke-width="49" stroke-linecap="round"/><path d="M${x0} 276C${x0 - 6 * m} 226 ${x - 34 * m} 176 ${x} 132" fill="none" stroke="${P}" stroke-width="45" stroke-linecap="round"/><circle cx="${x}" cy="131" r="22" fill="${PA}"/>${raya(`M${x - 8} 113v11M${x} 110v12M${x + 8} 113v11`)}`;
      g = pose === 'tapa' || pose === 'espia' ? cuerpo + `<g transform="translate(0 4)">${cabeza(pose === 'tapa' ? 'duerme' : 'mira')}</g>${brazo(158, 192, 1)}${pose === 'tapa' ? brazo(286, 252, -1) : `<rect x="262" y="232" width="40" height="40" rx="17" fill="${PA}"/>`}` : pose === 'lee' ? cuerpo + `<g class="ca"><g transform="translate(0 -4)">${cabeza('lee')}</g></g><g class="li"><path d="M118 186q52-17 104 4v86q-52-19-112-3z" fill="#e4672a"/><path d="M326 186q-52-17-104 4v86q52-19 112-3z" fill="#cc5518"/><path d="M122 182q50-14 100 7 50-21 100-7l1 6q-52-14-101 7-49-21-101-7z" fill="${C}"/><path d="M222 194v80" stroke="${N}" stroke-width="3" opacity=".5"/><circle cx="276" cy="232" r="17" fill="${C}"/><path d="M276 243c-8-5-10-8-10-12a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-2 7-10 12z" fill="#1f4636"/><rect x="98" y="218" width="36" height="25" rx="12.500" fill="${PA}"/><rect x="310" y="218" width="36" height="25" rx="12.500" fill="${PA}"/></g>` :
        cuerpo + `<g class="ca">${cabeza('mira')}</g>` + libro(112, 238, 220, 34, '#c33a22', '#f7ead7') + `<rect x="166" y="222" width="36" height="28" rx="13" fill="${PA}"/><rect x="242" y="222" width="36" height="28" rx="13" fill="${PA}"/>${raya('M178 238v8M189 238v8M254 238v8M265 238v8')}`;
    }
    const alt = { lee: 'El gatito lee contigo', mira: 'El gatito te espera con un libro', duerme: 'El gatito duerme sobre los libros', tapa: 'El gatito se tapa los ojos', espia: 'El gatito mira con un ojo' }[pose];
    return `<svg class="gt ${pose}" viewBox="0 0 460 290" role="img" aria-label="${alt}"><g filter="url(#rug)"><path d="M84 272V120a146 116 0 0 1 292 0v152z" fill="${cielo}"/><clipPath id="arco"><path d="M84 272V120a146 116 0 0 1 292 0v152z"/></clipPath><g clip-path="url(#arco)">${astro}${cerro}</g><path d="M84 272V120a146 116 0 0 1 292 0v152" fill="none" stroke="${C}" stroke-width="7"/>${luz}${planta}${g}${osc ? vela : taza}<path d="M0 270h460v14H0z" fill="${C}"/></g></svg>`;
  }

  const cara = k => `<svg viewBox="104 6 236 208" aria-hidden="true"${k ? ` style="${pelo(k)}"` : ''}>${cabeza('mira')}</svg>`;

  /* ---------- Imágenes para compartir ---------- */
  const FONDOS = { marfil: { n: 'Marfil', f: '#fffaf0', t: '#221a18', s: '#5c0f1f', l: 'rgba(92,15,31,.16)' }, verde: { n: 'Bosque', f: '#1f4636', t: '#f7eedd', s: '#f0a15c', l: 'rgba(247,238,221,.14)' }, vino: { n: 'Vino', f: '#5c0f1f', t: '#fbeadd', s: '#f0c9a0', l: 'rgba(251,234,221,.15)' } };
  const carga = src => new Promise(r => { const i = new Image; i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
  const CABEZA = new Path2D('M150 154c-15-52-14-104-4-128 3-9 12-9 19-3l32 30c16-5 34-5 50 0l32-30c7-6 16-6 19 3 10 24 11 76-4 128-13 35-41 49-72 49s-59-14-72-49z');
  function grano(x, W, H) { const c = document.createElement('canvas'); c.width = c.height = 220; const g = c.getContext('2d'), d = g.createImageData(220, 220); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 11; } g.putImageData(d, 0, 0); x.fillStyle = x.createPattern(c, 'repeat'); x.fillRect(0, 0, W, H); }
  function lineas(x, t, w) { const o = []; for (const p of t.split('\n')) { let l = ''; for (const k of p.split(/\s+/)) { const q = l ? l + ' ' + k : k; if (x.measureText(q).width > w && l) { o.push(l); l = k; } else l = q; } o.push(l); } return o; }
  async function base(estilo, cy) {
    await Promise.all(['400 60px "Instrument Serif"', 'italic 400 60px "Instrument Serif"', '500 30px "Instrument Sans"'].map(f => document.fonts.load(f))).catch(() => { });
    const c = document.createElement('canvas'), W = c.width = 1080, H = c.height = 1350, x = c.getContext('2d'), k = FONDOS[estilo] || FONDOS.marfil;
    x.fillStyle = k.f; x.fillRect(0, 0, W, H); x.strokeStyle = k.l; x.lineWidth = 2; for (let r = 250; r < 1300; r += 150) { x.beginPath(); x.arc(W / 2, cy, r, 0, 7); x.stroke(); } return { c, x, W, H, k };
  }
  function firma({ x, W, H, k }) {
    x.save(); x.translate(W / 2 - 92, H - 118); x.scale(.26, .26); x.translate(-140, -20); x.fillStyle = k.t; x.fill(CABEZA); x.fillStyle = k.f; for (const e of [194, 250]) { x.beginPath(); x.ellipse(e, 124, 21, 20, 0, 0, 7); x.fill(); } x.fillStyle = k.t; for (const e of [194, 250]) { x.beginPath(); x.ellipse(e, 128, 9, 13, 0, 0, 7); x.fill(); } x.restore();
    x.fillStyle = k.t; x.font = '400 54px "Instrument Serif"'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText('Lomo', W / 2 - 34, H - 92); grano(x, W, H);
  }
  async function pega(x, b, cx, cy, w, r = 0) {
    const h = w * 1.5, f = foto(b), i = await carga(f || dibujo(b)), [bg, tx] = colores(b); x.save(); x.translate(cx, cy); x.rotate(r); x.shadowColor = 'rgba(30,10,10,.45)'; x.shadowBlur = w * .16; x.shadowOffsetY = w * .09; x.fillStyle = bg; x.fillRect(-w / 2, -h / 2, w, h); x.shadowColor = 'transparent';
    if (i) { const e = Math.max(w / i.width, h / i.height), iw = i.width * e, ih = i.height * e; x.beginPath(); x.rect(-w / 2, -h / 2, w, h); x.clip(); x.drawImage(i, -iw / 2, -ih / 2, iw, ih); }
    if (!f) { const [fa, pe, st] = letra(b); x.fillStyle = tx; x.textAlign = 'left'; x.textBaseline = 'top'; const s = w * tam(b.titulo) / 100; x.font = `${st} ${pe} ${s}px ${fa}`; lineas(x, b.titulo, w * .82).slice(0, 4).forEach((l, n) => x.fillText(l, -w * .4, -h * .43 + n * s)); }
    x.restore();
  }
  async function tarjeta(texto, b, estilo) {
    const o = await base(estilo, b ? 960 : 675), { x, W, k } = o, alto = b ? 590 : 860; let s = 104, l; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    do { x.font = `400 ${s}px "Instrument Serif"`; l = lineas(x, texto, W - 200); s -= 4; } while (l.length * (s + 4) * 1.12 > alto && s > 30); s += 4;
    x.fillStyle = k.s; x.font = '400 190px "Instrument Serif"'; x.fillText('“', W / 2, 218); x.fillStyle = k.t; x.font = `400 ${s}px "Instrument Serif"`; const a = l.length * s * 1.12, y0 = 190 + (alto - a) / 2 + s * .85; l.forEach((t, i) => x.fillText(t, W / 2, y0 + i * s * 1.12));
    if (b) { await pega(x, b, W / 2, 940, 206, -.04); x.fillStyle = k.t; x.textAlign = 'center'; x.font = 'italic 400 46px "Instrument Serif"'; x.fillText(b.titulo.length > 44 ? b.titulo.slice(0, 42) + '…' : b.titulo, W / 2, 1158); if (b.autor) { x.font = '500 28px "Instrument Sans"'; x.fillStyle = k.s; x.fillText(b.autor, W / 2, 1200, W - 200); } }
    firma(o); return o.c;
  }
  async function resumen(anio, bs, pags, estilo = 'verde') {
    const o = await base(estilo, 760), { x, W, k } = o; x.textAlign = 'center'; x.fillStyle = k.t; x.font = '400 250px "Instrument Serif"'; x.fillText(anio, W / 2, 270); x.font = '400 66px "Instrument Serif"'; x.fillStyle = k.s; x.fillText(`${bs.length} ${bs.length === 1 ? 'libro' : 'libros'}${pags ? `, ${pags.toLocaleString('en-US')} páginas` : ''}`, W / 2, 366, W - 160);
    const v = bs.slice(0, 9), n = v.length, w = n <= 1 ? 400 : n <= 3 ? 280 : n <= 6 ? 230 : 180, fila = n <= 3 ? n : n <= 4 ? 2 : 3, filas = Math.ceil(n / fila);
    for (let i = 0; i < n; i++) { const f = Math.floor(i / fila), en = Math.min(fila, n - f * fila); await pega(x, v[i], W / 2 + (i % fila - (en - 1) / 2) * (w + 46), 800 + (f - (filas - 1) / 2) * (w * 1.5 + 34), w, ((i * 7) % 5 - 2) * .018); }
    firma(o); return o.c;
  }
  return { TINTAS, PAL, colores, tinta, letra, dibujo, foto, tam, conocida, gato, cara, pelo, GATOS, momento, tarjeta, resumen, FONDOS };
})();
