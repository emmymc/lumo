/* Lector de Lomo: importa PDF y EPUB, y los muestra como un libro de papel.
   Uso: Lector.importar(file) y Lector.abrir(libro, ganchos). */
window.Lector = (() => {
  const CDN = window.LOMO_CDN || {
    pdf: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
    worker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
    zip: 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
    pur: 'https://cdn.jsdelivr.net/npm/dompurify@3.5.0/dist/purify.min.js'
  };
  const MAX = 32 * 1024 * 1024, loads = {}, memo = new Map();
  const $ = id => document.getElementById(id);
  const lib = u => loads[u] ||= new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = u; s.onload = ok;
    s.onerror = () => { delete loads[u]; no(Error('No se pudo cargar el lector. Revisa tu conexión.')); };
    document.head.append(s);
  });
  const pdfLib = async () => { await lib(CDN.pdf); pdfjsLib.GlobalWorkerOptions.workerSrc = CDN.worker; return pdfjsLib; };
  const openPdf = async data => (await pdfLib()).getDocument({ data, isEvalSupported: false }).promise;
  const toBlob = (c, q = .84) => new Promise(r => c.toBlob(r, 'image/jpeg', q));
  const limpio = n => n.replace(/\.(pdf|epub)$/i, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();

  /* ---------- Importar ---------- */
  async function importar(file) {
    const n = file.name.toLowerCase();
    if (n.endsWith('.pdf') || file.type === 'application/pdf') return importPdf(file);
    if (n.endsWith('.epub') || file.type === 'application/epub+zip') return importEpub(file);
    throw Error('Solo puedo abrir PDF y EPUB.');
  }
  async function importPdf(file) {
    if (file.size > MAX) throw Error('Pesa más de 32 MB, que es el máximo por archivo.');
    let doc;
    try { doc = await openPdf(await file.arrayBuffer()); }
    catch (e) { throw Error(e?.name === 'PasswordException' ? 'Este PDF tiene contraseña.' : e?.name === 'InvalidPDFException' ? 'El PDF está dañado o no es válido.' : e.message); }
    const info = (await doc.getMetadata().catch(() => null))?.info || {};
    const bad = !info.Title || /^(untitled|sin t[ií]tulo|microsoft word|document\d*$)|\.(docx?|indd|qxd|pdf|tex)$/i.test(info.Title.trim());
    const pg = await doc.getPage(1), v = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: 520 / v.width });
    const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
    await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    const r = { tipo: 'pdf', blob: file, mime: 'application/pdf', titulo: bad ? limpio(file.name) : info.Title.trim(), autor: /^(anonymous|unknown|an[oó]nimo|user|admin.*)$/i.test((info.Author || '').trim()) ? '' : (info.Author || '').trim(), paginas: doc.numPages, portada: await toBlob(c) };
    doc.destroy(); return r;
  }
  const xml = s => new DOMParser().parseFromString(s, 'application/xml');
  const tags = (d, t) => [...d.getElementsByTagNameNS('*', t)];
  const ruta = (base, h) => { try { return decodeURIComponent(new URL(h, 'http://x/' + base).pathname.slice(1)); } catch { return ''; } };
  const PUR = { ALLOWED_TAGS: 'h1 h2 h3 h4 h5 h6 p em i b strong u s small blockquote ul ol li dl dt dd br hr img div span sup sub table thead tbody tr td th figure figcaption pre code section'.split(' '), ALLOWED_ATTR: ['data-i', 'width', 'height', 'colspan', 'rowspan'], ALLOW_DATA_ATTR: false };
  async function imagen(blob) {
    const u = URL.createObjectURL(blob);
    try {
      const i = new Image; i.src = u; await i.decode();
      const w0 = i.naturalWidth || 600, h0 = i.naturalHeight || 800, s = Math.min(1, 1000 / Math.max(w0, h0)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w0 * s)); c.height = Math.max(1, Math.round(h0 * s));
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height);
      return { d: c.toDataURL('image/jpeg', .82), w: c.width, h: c.height, blob: await toBlob(c) };
    } finally { URL.revokeObjectURL(u); }
  }
  async function importEpub(file) {
    await Promise.all([lib(CDN.zip), lib(CDN.pur)]);
    let z; try { z = await JSZip.loadAsync(file); } catch { throw Error('El EPUB está dañado o no es válido.'); }
    const txt = async p => { const f = z.file(p); return f ? f.async('string') : null; };
    const cont = await txt('META-INF/container.xml'); if (!cont) throw Error('Este archivo no es un EPUB válido.');
    const opfP = tags(xml(cont), 'rootfile')[0]?.getAttribute('full-path'), opfT = opfP && await txt(opfP);
    if (!opfT) throw Error('Este EPUB no trae su índice de contenido.');
    const opf = xml(opfT), man = new Map, byId = new Map;
    for (const i of tags(opf, 'item')) { const o = { p: ruta(opfP, i.getAttribute('href') || ''), t: i.getAttribute('media-type') || '', k: i.getAttribute('properties') || '' }; byId.set(i.getAttribute('id'), o); man.set(o.p, o); }
    const spine = tags(opf, 'itemref').map(r => byId.get(r.getAttribute('idref'))).filter(Boolean);
    const enc = await txt('META-INF/encryption.xml');
    if (enc) { const e = new Set(tags(xml(enc), 'CipherReference').map(c => ruta('', c.getAttribute('URI') || ''))); if (spine.some(s => e.has(s.p))) throw Error('Este EPUB tiene protección de la tienda (DRM) y no se puede abrir aquí.'); }
    const toc = new Map, nav = [...byId.values()].find(o => /\bnav\b/.test(o.k)), ncx = [...byId.values()].find(o => /ncx/.test(o.t));
    if (nav) { const d = new DOMParser().parseFromString(await txt(nav.p) || '', 'text/html'); for (const a of d.querySelectorAll('nav a[href]')) { const p = ruta(nav.p, a.getAttribute('href')); if (!toc.has(p)) toc.set(p, a.textContent.trim()); } }
    else if (ncx) for (const n of tags(xml(await txt(ncx.p) || '<x/>'), 'navPoint')) { const p = ruta(ncx.p, tags(n, 'content')[0]?.getAttribute('src') || ''); if (!toc.has(p)) toc.set(p, (tags(n, 'text')[0]?.textContent || '').trim()); }
    const imgs = {}, blobs = {}, caps = [];
    const img = async p => {
      if (p in imgs) return imgs[p]; imgs[p] = null; const f = z.file(p); if (!f) return null;
      try { const r = await imagen(new Blob([await f.async('arraybuffer')], { type: man.get(p)?.t || 'image/jpeg' })); blobs[p] = r.blob; return imgs[p] = { d: r.d, w: r.w, h: r.h }; } catch { return null; }
    };
    for (const s of spine) {
      if (s === nav) continue;
      let h = await txt(s.p); if (h == null) continue;
      h = h.replace(/<(title|script|style|a|div|p|span|i|b|em|strong|h[1-6]|td|li)\b([^>]*?)\/>/gi, '<$1$2></$1>');
      const d = new DOMParser().parseFromString(h, 'text/html');
      for (const e of [...d.querySelectorAll('img,svg')]) {
        const q = e.tagName.toLowerCase() === 'svg' ? e.querySelector('image') : e, src = q && (q.getAttribute('src') || q.getAttribute('xlink:href') || q.getAttribute('href')), p = src && ruta(s.p, src), r = p && await img(p);
        if (r) { const n = d.createElement('img'); n.setAttribute('data-i', p); n.setAttribute('width', r.w); n.setAttribute('height', r.h); e.replaceWith(n); } else e.remove();
      }
      const html = DOMPurify.sanitize(d.body.innerHTML, PUR);
      if (!/data-i=/.test(html) && !d.body.textContent.trim()) continue;
      caps.push({ t: toc.get(s.p) || '', h: html });
    }
    if (!caps.length) throw Error('No encontré texto en este EPUB.');
    for (const k in imgs) if (!imgs[k]) delete imgs[k];
    const cid = tags(opf, 'meta').find(m => m.getAttribute('name') === 'cover')?.getAttribute('content');
    const cov = [...byId.values()].find(o => /cover-image/.test(o.k)) || byId.get(cid);
    if (cov && /image/.test(cov.t)) await img(cov.p);
    const blob = new Blob([JSON.stringify({ v: 1, caps, imgs })], { type: 'application/json' });
    if (blob.size > MAX) throw Error('Tiene demasiadas imágenes: pasa de 32 MB.');
    return { tipo: 'epub', blob, mime: 'application/json', titulo: tags(opf, 'title')[0]?.textContent.trim() || limpio(file.name), autor: tags(opf, 'creator').map(c => c.textContent.trim()).filter(Boolean).slice(0, 2).join(' y '), paginas: null, portada: blobs[cov?.p] || Object.values(blobs)[0] || null };
  }

  /* ---------- Papel ---------- */
  const TONOS = { crema: { n: 'Crema', c: [248, 239, 220], ink: '#40322c' }, blanco: { n: 'Blanco', c: [252, 250, 246], ink: '#33292c' }, noche: { n: 'Noche', c: [44, 37, 48], ink: '#e2d6d0' } };
  function papel(tono, tex) {
    const S = 360, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), b = TONOS[tono].c, k = tex ? 1 : 0;
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    x.fillStyle = `rgb(${b})`; x.fillRect(0, 0, S, S); if (!k) return c;
    const wrap = (px, py, r, f) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (px + dx > -r && px + dx < S + r && py + dy > -r && py + dy < S + r) f(px + dx, py + dy); };
    for (let i = 0; i < 46; i++) { const r = 24 + rnd() * 62, d = rnd() > .5; wrap(rnd() * S, rnd() * S, r, (X, Y) => { const g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, d ? 'rgba(125,88,50,.05)' : 'rgba(255,255,255,.07)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(X - r, Y - r, 2 * r, 2 * r); }); }
    const im = x.getImageData(0, 0, S, S), D = im.data; let prev = 0;
    for (let i = 0; i < D.length; i += 4) { prev = prev * .45 + (rnd() - .5) * 17; D[i] += prev; D[i + 1] += prev; D[i + 2] += prev * 1.15; } x.putImageData(im, 0, 0);
    x.lineWidth = .7; for (let i = 0; i < 150; i++) { const l = 5 + rnd() * 15, a = rnd() * 6.3, q = rnd() - .5, d = rnd() > .45; wrap(rnd() * S, rnd() * S, 22, (X, Y) => { x.strokeStyle = d ? 'rgba(110,78,48,.15)' : 'rgba(255,255,255,.22)'; x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + Math.cos(a + q) * l / 2, Y + Math.sin(a + q) * l / 2, X + Math.cos(a) * l, Y + Math.sin(a) * l); x.stroke(); }); }
    return c;
  }

  /* ---------- Lector ---------- */
  const LETRAS = { literata: { n: 'Literata', f: 'Literata,Georgia,serif' }, lora: { n: 'Lora', f: 'Lora,Georgia,serif' }, atkinson: { n: 'Atkinson', f: '"Atkinson Hyperlegible",Verdana,sans-serif' }, sans: { n: 'Instrument', f: '"Instrument Sans",sans-serif' } };
  let R = null;
  const pref = (() => { let p = {}; try { p = JSON.parse(localStorage.lomoLector || '{}'); } catch { } return { tono: TONOS[p.tono] ? p.tono : 'crema', tex: p.tex !== false, esc: Math.max(-4, Math.min(8, +p.esc || 0)), letra: LETRAS[p.letra] ? p.letra : 'literata' }; })();
  const ponLetra = () => document.documentElement.style.setProperty('--letra', LETRAS[pref.letra].f);
  const cambia = o => { Object.assign(pref, o); pref.esc = Math.max(-4, Math.min(8, pref.esc)); guardaPref(); ponLetra(); if (R) { botones(); montar(); } };
  function muestra(e) { e.style.setProperty('--papel', `url(${papel(pref.tono, pref.tex).toDataURL()})`); e.style.setProperty('--tinta', TONOS[pref.tono].ink); e.style.setProperty('--fibra', `rgb(${TONOS[pref.tono].c})`); e.style.fontSize = Math.round(17 * 1.09 ** pref.esc * 2) / 2 + 'px'; }
  const guardaPref = () => { try { localStorage.lomoLector = JSON.stringify(pref); } catch { } };
  const estado = t => { $('rMsg').textContent = t || ''; $('rMsg').hidden = !t; };

  async function abrir(libro, g) {
    if (R) cerrar();
    const r = R = { libro, g, tipo: libro.archivoTipo, pos: libro.lector || null, base: 0, N: 0, zoom: 1, els: new Map, ver: 0, W: 0, H: 0 };
    $('rTit').textContent = libro.titulo; $('dR').style.setProperty('--tapa', g.color || '#7a5a6b');
    $('rStage').replaceChildren(); $('rPie').textContent = ''; cierraPaneles(); $('rSel').hidden = true; pest = 'idx'; $('rRango').value = 0;
    if (!$('dR').open) $('dR').showModal(); estado('Abriendo el libro…');
    try {
      let blob = memo.get(libro.archivo);
      if (!blob) { blob = await Nube.leer(libro.archivo); memo.clear(); memo.set(libro.archivo, blob); }
      if (R !== r) return;
      if (r.tipo === 'pdf') {
        r.doc = await openPdf(await blob.arrayBuffer()); if (R !== r) return r.doc.destroy();
        r.N = r.doc.numPages; const v = (await r.doc.getPage(Math.min(2, r.N))).getViewport({ scale: 1 }); r.ratio = v.width / v.height;
        r.toc = []; try { for (const o of (await r.doc.getOutline() || []).slice(0, 200)) { const d = typeof o.dest === 'string' ? await r.doc.getDestination(o.dest) : o.dest; if (d) r.toc.push([o.title, typeof d[0] === 'number' ? d[0] : await r.doc.getPageIndex(d[0])]); } } catch { }
      } else {
        await lib(CDN.pur); const j = JSON.parse(await blob.text()); r.urls = {};
        for (const k in j.imgs) { const [h, b] = j.imgs[k].d.split(','); r.urls[k] = URL.createObjectURL(new Blob([Uint8Array.from(atob(b), c => c.charCodeAt(0))], { type: 'image/jpeg' })); }
        r.caps = j.caps.map(c => { const f = DOMPurify.sanitize(c.h, { ...PUR, RETURN_DOM_FRAGMENT: true }); for (const i of f.querySelectorAll('img')) { const u = r.urls[i.getAttribute('data-i')]; u ? i.src = u : i.remove(); i.alt = ''; i.draggable = false; } return { t: c.t, f }; });
      }
      if (R !== r) return; await montar();
    } catch (e) { if (R === r) estado(e?.message || 'No se pudo abrir el libro.'); }
  }
  const estiloFlujo = r => `width:${r.cw}px;height:${r.ch}px;column-width:${r.cw}px;column-gap:${r.gap}px;font-size:${r.fs}px;line-height:${r.lh}px;hyphens:${r.cw / r.fs < 24 ? 'auto' : 'manual'}`;
  let turno = 0;
  async function montar() {
    const r = R, t = ++turno; if (!r) return; suelta();
    const box = $('rBox'), aw = box.clientWidth, ah = box.clientHeight; if (!aw) return;
    r.doble = aw >= 820 && aw > ah * 1.05;
    const mw = (r.doble ? (aw - 56) / 2 : aw - 20), mh = ah - (r.doble ? 22 : 12), ratio = r.tipo === 'pdf' ? r.ratio : r.doble ? Math.min(.96, Math.max(.62, mw / mh)) : Math.min(.8, Math.max(.46, mw / mh));
    r.H = Math.floor(Math.min(mh, mw / ratio) * r.zoom); r.W = Math.floor(r.H * ratio); r.ver++; r.els.clear();
    const st = $('rStage'); st.replaceChildren(); st.style.width = (r.doble ? 2 : 1) * r.W + 'px'; st.style.height = r.H + 'px'; st.classList.toggle('uno', !r.doble); box.classList.toggle('zoom', r.zoom > 1);
    r.tile = papel(pref.tono, pref.tex); st.style.setProperty('--papel', `url(${r.tile.toDataURL()})`); st.style.setProperty('--tinta', TONOS[pref.tono].ink); st.style.setProperty('--fibra', `rgb(${TONOS[pref.tono].c})`); $('dR').dataset.tono = pref.tono;
    if (r.tipo === 'epub') {
      const mx = Math.round(r.W * (r.doble ? .08 : .065)); r.mx = mx; r.cw = r.W - 2 * mx; r.gap = 40;
      const base = r.doble ? Math.max(13, Math.min(17, r.cw / 32)) : Math.max(15, Math.min(18, r.cw / 26)); r.fs = Math.max(10, Math.round(base * 1.09 ** pref.esc * 2) / 2); r.lh = Math.round(r.fs * 1.42);
      r.my = Math.max(16, Math.round(r.H * .042)); r.ch = Math.floor((r.H - 2 * r.my - 16) / r.lh) * r.lh;
      const m = document.createElement('div'); m.className = 'flujo'; m.style.cssText = estiloFlujo(r) + ';position:absolute;visibility:hidden;left:0;top:0'; st.append(m);
      await document.fonts?.load(`${r.fs}px ${LETRAS[pref.letra].f}`).catch(() => { }); if (t !== turno) return;
      r.pags = new Map; const ms = lista().concat(r.g.ancla ? [{ ...r.g.ancla, id: '_ir' }] : []); let n = 0, t0 = performance.now();
      for (const [i, c] of r.caps.entries()) {
        m.replaceChildren(c.f.cloneNode(true)); c.ini = n; c.n = Math.max(1, Math.round((m.scrollWidth + r.gap) / (r.cw + r.gap))); { const q = ms.filter(k => k.c === i); if (q.length) medir(m, i, q); } n += c.n;
        if (performance.now() - t0 > 60) { estado(`Preparando las páginas… ${Math.round(i / r.caps.length * 100)}%`); await new Promise(q => setTimeout(q)); if (t !== turno || R !== r) return; t0 = performance.now(); }
      }
      m.remove(); r.N = n; r.toc = r.caps.filter(c => c.t).map(c => [c.t, c.ini]);
    }
    estado(''); r.sg = JSON.stringify(r.g.marcas()); if (r.tipo === 'pdf') ubica();
    const p = r.pos, pg = !p ? 0 : r.tipo === 'pdf' ? p.p || 0 : (c => c ? c.ini + Math.min(c.n - 1, Math.floor((p.f || 0) * c.n + .001)) : 0)(r.caps[p.c || 0]);
    r.sh = ['som', 'bri', 'cae'].map(k => { const e = document.createElement('div'); e.className = k; e.hidden = true; return e; }); r.cae = document.createElement('div'); r.sh[2].append(r.cae); r.vac = hoja();
    for (const k of ['tapa', 'canto ci', 'canto cd']) { const e = document.createElement('div'); e.className = k; st.append(e); } st.append(...r.sh, r.vac);
    if (!$('rPanel').hidden) panel(); $('rRango').max = r.N; $('rRango').min = 1;
    if (r.g.ancla) { const z = r.tipo === 'pdf' ? r.g.ancla.c : r.pags.get('_ir') ?? pg; r.g.ancla = null; ir(z); } else ir(pg, true);
  }
  /* ---------- Marcas, resaltados y apuntes ----------
     Ancla: c = capítulo (EPUB) o página (PDF); a y b = posición del texto; f = fracción del capítulo. */
  const COL = { mantequilla: '#f7d778', rosa: '#f0aea6', salvia: '#b4cf9f', azul: '#a9c8dd' }, NOMC = { mantequilla: 'Amarillo', rosa: 'Rosa', salvia: 'Verde', azul: 'Azul' };
  const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const textos = root => { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), o = []; while (w.nextNode()) o.push(w.currentNode); return o; };
  const seco = t => String(t || '').replace(/[\s\u00ad-]+/g, '');
  const lista = () => R ? R.g.marcas().filter(m => (m.fmt || R.tipo) === R.tipo && Number.isInteger(m.c)) : [];
  const capDe = n => { let i = R.caps.length - 1; while (R.caps[i].ini > n) i--; return i; };
  function medir(m, i, ms) {
    const r = R, c = r.caps[i], ns = textos(m), x0 = m.getBoundingClientRect().left, g = document.createRange();
    for (const k of ms) {
      let p = Math.floor((k.f || 0) * c.n + .001);
      if (Number.isInteger(k.a)) { let q = 0; busca: for (const n of ns) { const L = n.length; if (q + L > k.a) for (let o = Math.max(0, k.a - q); o < L; o++) { g.setStart(n, o); g.setEnd(n, o + 1); const b = g.getBoundingClientRect(); if (b.width) { p = Math.floor((b.left - x0 + 2) / (r.cw + r.gap)); break busca; } } q += L; } }
      r.pags.set(k.id, c.ini + Math.max(0, Math.min(c.n - 1, p)));
    }
  }
  function ubica() {
    const r = R, ms = lista(); if (r.tipo === 'pdf') { r.pags = new Map(ms.map(m => [m.id, m.c])); return ms; }
    const faltan = ms.filter(m => !r.pags.has(m.id) && r.caps[m.c]); if (!faltan.length) return ms;
    const m = mk('div', 'flujo'); m.style.cssText = estiloFlujo(r) + ';position:absolute;visibility:hidden;left:0;top:0'; $('rStage').append(m);
    for (const i of new Set(faltan.map(k => k.c))) { m.replaceChildren(r.caps[i].f.cloneNode(true)); medir(m, i, faltan.filter(k => k.c === i)); } m.remove(); return ms;
  }
  function resalta(root, ms) {
    const v = root.querySelectorAll('mark'); if (v.length) { v.forEach(m => m.replaceWith(...m.childNodes)); root.normalize(); }
    if (!ms.length) return; const todo = root.textContent;
    for (const k of ms) {
      if (seco(todo.slice(k.a, k.b)) !== seco(k.texto)) continue; let q = 0;
      for (const n of textos(root)) { const a = Math.max(0, k.a - q), b = Math.min(n.length, k.b - q); q += n.length; if (b <= a || !n.data.slice(a, b).trim() && !root.classList.contains('capa')) continue; let t = n; if (a) t = t.splitText(a); if (b - a < t.length) t.splitText(b - a); const e = mk('mark'); e.dataset.m = k.id; e.style.background = COL[k.color] || COL.mantequilla; if (k.apunte) e.className = 'con'; t.replaceWith(e); e.append(t); }
    }
  }
  const SVGC = '<svg viewBox="0 0 20 34" aria-hidden="true"><path d="M2 0h16v32l-8-7-8 7z"/></svg>', SVGN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="p" d="M3 3h18v12l-6 6H3z"/><path class="d" d="M21 15h-6v6z"/><path class="l" d="M7 8h10M7 12h6"/></svg>';
  function adorna(e, n, ms) {
    const r = R; e.querySelectorAll(':scope>.cinta,:scope>.pos').forEach(x => x.remove()); const aqui = ms.filter(m => r.pags.get(m.id) === n), mc = aqui.find(m => m.tipo === 'marca'), b = mk('button', 'cinta' + (mc ? ' si' : ''));
    b.innerHTML = SVGC; b.title = mc ? 'Quitar marca' : 'Marcar esta página'; b.setAttribute('aria-label', `${b.title} (${n + 1})`); b.setAttribute('aria-pressed', !!mc);
    b.onclick = () => { if (mc) return R.g.borra(mc.id); const a = inicio(n); R.g.nueva({ tipo: 'marca', ...a }); }; e.append(b);
    aqui.filter(m => m.tipo === 'nota' || m.apunte).forEach((m, i) => { const p = mk('button', 'pos'); p.innerHTML = SVGN; p.style.top = 58 + i * 34 + 'px'; p.style.setProperty('--n', COL[m.color] || COL.mantequilla); const t = m.apunte || m.texto; p.title = t; p.setAttribute('aria-label', 'Abrir apunte: ' + t.slice(0, 60)); p.onclick = () => editar(m); e.append(p); });
    const root = e.querySelector('.flujo,.capa'); if (root) { const c = r.tipo === 'pdf' ? n : capDe(n); resalta(root, ms.filter(m => m.tipo === 'resaltado' && m.c === c)); }
  }
  function refresca() {
    const r = R; if (!r?.vac || r.F) return; const sg = JSON.stringify(r.g.marcas()); if (sg === r.sg) return; r.sg = sg;
    const ms = ubica(); for (const [n, e] of r.els) adorna(e, n, ms); if (!$('rPanel').hidden) panel();
  }
  /* Dónde empieza una página, para poder volver aunque cambie el tamaño de letra */
  function inicio(n) {
    const r = R; if (r.tipo === 'pdf') { const t = r.els.get(n)?.querySelector('.capa'); return { c: n, pagina: n + 1, fmt: 'pdf', texto: t ? textos(t).map(x => x.data).join(' ').replace(/\s+/g, ' ').trim().slice(0, 90) : '' }; }
    const i = capDe(n), c = r.caps[i], e = r.els.get(n), o = { c: i, f: (n - c.ini) / c.n, cap: c.t, fmt: 'epub', texto: '' }; if (!e) return o;
    const v = e.querySelector('.vent').getBoundingClientRect(), root = e.querySelector('.flujo'), g = document.createRange(); let q = 0;
    const en = b => b.width > 0 && b.left >= v.left - 2 && b.left < v.right;
    for (const t of textos(root)) { g.selectNodeContents(t); if (t.data.trim() && [...g.getClientRects()].some(en)) for (let k = 0; k < t.length; k++) { g.setStart(t, k); g.setEnd(t, k + 1); if (en(g.getBoundingClientRect())) { o.a = q + k; o.texto = root.textContent.slice(o.a, o.a + 90).replace(/\s+/g, ' ').trim(); return o; } } q += t.length; }
    return o;
  }
  /* Selección */
  let elegido = null;
  const raiz = n => (n?.nodeType === 1 ? n : n?.parentElement)?.closest('.flujo,.capa');
  const nEl = root => { for (const [n, e] of R.els) if (e.contains(root)) return n; return -1; };
  function mira() {
    const s = getSelection(), bar = $('rSel'); elegido = null; bar.hidden = true;
    if (!R?.vac || R.F || !s.rangeCount || s.isCollapsed || !String(s).trim()) return; const g = s.getRangeAt(0), A = raiz(g.startContainer), B = raiz(g.endContainer); if (!A && !B) return;
    const ofs = (root, n, o) => { const x = document.createRange(); x.selectNodeContents(root); x.setEnd(n, o); return x.toString().length; }, cap = root => { const n = nEl(root); return n < 0 ? -1 : R.tipo === 'pdf' ? n : capDe(n); };
    const P = A || B, c = cap(P); if (c < 0) return; let a = A ? ofs(A, g.startContainer, g.startOffset) : 0, b = B && cap(B) === c ? ofs(B, g.endContainer, g.endOffset) : P.textContent.length; if (a > b) [a, b] = [b, a];
    const T = P.textContent; while (a < b && /\s/.test(T[a])) a++; while (b > a && /\s/.test(T[b - 1])) b--; if (b <= a) return; const a0 = a, b0 = b, L = /[\p{L}\p{N}]/u; while (a > 0 && L.test(T[a]) && L.test(T[a - 1])) a--; while (b < T.length && L.test(T[b - 1]) && L.test(T[b])) b++;
    let texto = A === B ? T.slice(a, a0) + String(s).trim() + T.slice(b0, b) : T.slice(a, b); if (seco(texto) !== seco(T.slice(a, b))) texto = T.slice(a, b); texto = texto.replace(/(\p{Ll})-\s*\n\s*(\p{Ll})/gu, '$1-$2').replace(/\s+/g, ' ').trim();
    elegido = { tipo: 'resaltado', c, a, b, texto, fmt: R.tipo, ...(R.tipo === 'pdf' ? { pagina: c + 1 } : { cap: R.caps[c].t }) };
    bar.hidden = false; const q = [...g.getClientRects()].filter(x => x.width > 1), D = $('dR').getBoundingClientRect(), z = q.length ? { t: Math.min(...q.map(x => x.top)), b: Math.max(...q.map(x => x.bottom)), x: (Math.min(...q.map(x => x.left)) + Math.max(...q.map(x => x.right))) / 2 } : { t: 90, b: 110, x: D.width / 2 };
    const w = bar.offsetWidth, h = bar.offsetHeight, abajo = matchMedia('(pointer:coarse)').matches || z.t - h - 10 < 4; bar.style.left = Math.max(8, Math.min(D.width - w - 8, z.x - w / 2)) + 'px'; bar.style.top = Math.max(8, Math.min(D.height - h - 8, abajo ? z.b + 14 : z.t - h - 10)) + 'px';
  }
  function crea(color, luego) { if (!elegido) return; const m = { ...elegido, color, apunte: '' }, id = R.g.nueva(m); getSelection().removeAllRanges(); $('rSel').hidden = true; elegido = null; if (luego) editar({ ...m, id }); }
  const cierraPaneles = () => { let h = false; for (const i of ['rAj', 'rEd', 'rPanel']) if (!$(i).hidden) { $(i).hidden = true; h = true; } return h; };
  let edit = null;
  function editar(m) {
    cierraPaneles(); edit = m; const es = m.tipo === 'resaltado', nueva = !m.id, f = $('rEd'); f.hidden = false;
    $('rEt').textContent = es ? 'Resaltado' : nueva ? 'Nuevo apunte' : 'Apunte'; $('rEq').hidden = !es; $('rEq').textContent = es ? m.texto : ''; $('rEx').value = es ? m.apunte || '' : m.texto || ''; $('rEx').required = !es; $('rEb').hidden = nueva; $('rEc').hidden = !es;
    const P = [R.base - 1, R.base].filter(n => n >= 0 && n < R.N), s = $('rEp'); s.hidden = !nueva || !R.doble || P.length < 2; s.replaceChildren(...P.map(n => new Option('En la página ' + (n + 1), n))); colores(); $('rEx').focus();
  }
  const colores = () => $('rEc').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === (edit?.color || 'mantequilla')));
  let pest = 'idx';
  function panel() {
    const r = R, L = $('rPl'), ms = ubica(), pag = m => r.pags.get(m.id) ?? 0; $('rPanel').querySelectorAll('[data-p]').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === pest));
    const fila = (n, t, sub, col, borra, toca) => { const d = mk('div', 'fila'), b = mk('button', 'ira'), x = mk('span', 'q', t); if (col) x.style.boxShadow = `inset 4px 0 0 ${col}`, x.style.paddingLeft = '12px'; b.append(x); if (sub) b.append(mk('span', 'sub', sub)); b.append(mk('span', 'pg', 'Página ' + (n + 1))); b.onclick = () => { suelta(); if (innerWidth < 760) $('rPanel').hidden = true; ir(n); toca?.(); }; d.append(b); if (borra) { const y = mk('button', 'ib', '×'); y.setAttribute('aria-label', 'Borrar'); y.onclick = borra; d.append(y); } return d; };
    const o = pest === 'idx' ? (r.toc || []).map(([t, n]) => fila(n, t)) : ms.filter(m => pest === 'mar' ? m.tipo === 'marca' : m.tipo !== 'marca').sort((a, b) => pag(a) - pag(b) || (a.a || 0) - (b.a || 0)).map(m => fila(pag(m), m.tipo === 'nota' ? m.texto : m.texto || m.cap || 'Página marcada', m.apunte, m.tipo === 'resaltado' ? COL[m.color] : '', () => r.g.borra(m.id)));
    L.replaceChildren(...(o.length ? o : [mk('p', '', { idx: 'Este libro no trae índice.', mar: 'Toca la cinta en la esquina de arriba de una página para marcarla.', apu: 'Selecciona texto para resaltarlo, o toca el lápiz para escribir un apunte en la página.' }[pest])]));
  }
  const hoja = () => { const e = document.createElement('div'); e.className = 'hoja'; e.style.width = R.W + 'px'; e.style.height = R.H + 'px'; e.style.display = 'none'; return e; };
  function el(n) {
    const r = R; if (n < 0 || n >= r.N) return null; let e = r.els.get(n); if (e) return e;
    e = hoja(); e.classList.add(r.doble && n % 2 ? 'izq' : 'der'); r.els.set(n, e); $('rStage').append(e);
    if (r.tipo === 'pdf') { r.cola = (r.cola || []).filter(x => x !== n); r.cola.push(n); pinta(); }
    else {
      let i = r.caps.length - 1; while (r.caps[i].ini > n) i--; const c = r.caps[i], v = document.createElement('div'), f = document.createElement('div');
      v.className = 'vent'; v.style.cssText = `left:${r.mx}px;top:${r.my}px;width:${r.cw}px;height:${r.ch}px`; f.className = 'flujo'; f.style.cssText = estiloFlujo(r) + `;transform:translateX(${-(n - c.ini) * (r.cw + r.gap)}px)`; f.append(c.f.cloneNode(true)); v.append(f);
      const q = document.createElement('span'); q.className = 'num'; q.textContent = n + 1; e.append(v, q);
    }
    adorna(e, n, ubica()); return e;
  }
  async function pinta() {
    const r = R; if (!r || r.pintando) return; r.pintando = true;
    try {
      while (R === r && r.cola?.length) {
        const vis = new Set([r.base, r.base - 1]), i = r.cola.findIndex(n => vis.has(n)), n = r.cola.splice(i < 0 ? 0 : i, 1)[0], e = r.els.get(n), ver = r.ver; if (!e) continue;
        try {
          const pg = await r.doc.getPage(n + 1), d = Math.min(2, devicePixelRatio || 1) * (r.zoom > 1.6 ? .8 : 1), v1 = pg.getViewport({ scale: 1 }), W = Math.round(r.W * d), H = Math.round(r.H * d), s = Math.min(W / v1.width, H / v1.height), vp = pg.getViewport({ scale: s });
          const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
          await pg.render({ canvasContext: x, viewport: vp, transform: [1, 0, 0, 1, (W - vp.width) / 2, (H - vp.height) / 2] }).promise;
          if (R !== r || ver !== r.ver || r.els.get(n) !== e) continue;
          x.setTransform(1, 0, 0, 1, 0, 0); const pat = x.createPattern(r.tile, 'repeat'); pat.setTransform?.(new DOMMatrix().scale(d));
          if (pref.tono === 'noche') { x.globalCompositeOperation = 'difference'; x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'multiply'; x.fillStyle = '#cfc2bd'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'screen'; } else x.globalCompositeOperation = 'multiply';
          x.fillStyle = pat; x.fillRect(0, 0, W, H); e.querySelector('canvas,.fallo')?.remove(); e.prepend(c);
          const capa = mk('div', 'capa'), vt = pg.getViewport({ scale: s / d }); capa.style.cssText = `left:${(r.W - vt.width) / 2}px;top:${(r.H - vt.height) / 2}px;width:${vt.width}px;height:${vt.height}px;--scale-factor:${s / d}`;
          try { await pdfjsLib.renderTextLayer({ textContentSource: await pg.getTextContent(), container: capa, viewport: vt, textDivs: [] }).promise; if (R === r && ver === r.ver && r.els.get(n) === e) { e.querySelector('.capa')?.remove(); c.after(capa); adorna(e, n, ubica()); } } catch { }
        } catch (err) { if (R === r && ver === r.ver) { const p = document.createElement('p'); p.className = 'fallo'; p.textContent = 'No se pudo dibujar esta página.'; e.prepend(p); } }
      }
    } finally { r.pintando = false; }
    if (R && R !== r) pinta();
  }
  const paso = () => R.doble ? 2 : 1, tope = () => R.doble ? (R.N % 2 ? R.N - 1 : R.N) : R.N - 1;
  const pon = (e, x, z) => { if (!e) return; e.style.display = ''; e.style.zIndex = z; e.style.clipPath = ''; e.style.transform = `translate(${x}px,0)`; };
  function coloca() {
    const r = R; for (const e of r.els.values()) e.style.display = 'none'; r.vac.style.display = 'none'; for (const s of r.sh) s.hidden = true;
    if (r.doble) pon(el(r.base - 1), -r.W, 1); pon(el(r.base), 0, 1);
    for (const n of r.doble ? [2, 1, 3, -2, -3] : [1, 2, -1]) el(r.base + n);
    for (const [n, e] of r.els) if (Math.abs(n - r.base) > 7) { e.remove(); r.els.delete(n); }
    const st = $('rStage'), solo = r.doble && r.base === 0, fin = r.doble && r.base >= r.N; st.style.transform = `translateX(${solo ? -r.W / 2 : fin ? r.W / 2 : 0}px)`;
    const f = r.N > 1 ? r.base / tope() : 0, [tapa, ci, cd] = st.children; tapa.style.left = (solo ? r.W : 0) - 13 + 'px'; tapa.style.right = (fin ? r.W : 0) - 13 + 'px';
    const g = Math.min(8, 3 + r.N / 60); ci.style.width = r.doble && !solo ? 1 + f * g + 'px' : 0; cd.style.width = fin ? 0 : 1 + (1 - f) * g + 'px';
  }
  function ir(n, quieto) {
    const r = R; n = Math.max(0, Math.min(r.N - 1, n)); r.base = r.doble ? Math.min(tope(), n + n % 2) : n; coloca(); avisa(quieto);
  }
  function avisa(quieto) {
    const r = R, ult = Math.min(r.N, r.doble ? r.base + 1 : r.base + 1), p = Math.min(r.base, r.N - 1);
    r.ult = ult;
    if (!quieto) { if (r.tipo === 'pdf') r.pos = { p }; else { let i = r.caps.length - 1; while (r.caps[i].ini > p) i--; r.pos = { c: i, f: (p - r.caps[i].ini) / r.caps[i].n }; } r.g.cambio(r.pos, ult / r.N, ult >= r.N); }
    $('rRango').value = ult; $('rPie').textContent = r.doble && r.base > 0 && r.base < r.N ? `${r.base} y ${r.base + 1} de ${r.N}` : `${ult} de ${r.N}`;
    $('rAnt').disabled = r.base <= 0; $('rSig').disabled = r.base >= tope();
  }

  /* Doblez: la esquina C va al punto P; la línea de doblez es la mediatriz. */
  function prepara(b) {
    const r = R; coloca(); for (const e of r.els.values()) e.style.display = 'none';
    const F = r.F = { b, A: el(b), B: r.doble ? el(b + 1) || r.vac : r.vac };
    if (r.doble) pon(el(b - 1), -r.W, 1); pon(el(b + paso()), 0, 1); pon(F.A, 0, 2); pon(F.B, 0, 5);
    $('rStage').children[0].style.left = (r.doble && b === 0 ? r.W : 0) - 13 + 'px'; $('rStage').children[0].style.right = '-13px'; $('rStage').style.transform = '';
    return F;
  }
  const corta = (P, n, d) => { const o = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], x = n[0] * a[0] + n[1] * a[1] - d, y = n[0] * b[0] + n[1] * b[1] - d; if (x >= 0) o.push(a); if (x * y < 0) { const t = x / (x - y); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return o; };
  const poly = P => P.length > 2 ? `polygon(${P.map(p => p[0].toFixed(1) + 'px ' + p[1].toFixed(1) + 'px').join()})` : 'polygon(0 0,0 0,0 0)';
  function dobla(px, py, cy) {
    const r = R, { W, H, F } = r; F.cy = cy; F.P = [px, py];
    const lim = (sx, sy, m) => { const dx = px - sx, dy = py - sy, l = Math.hypot(dx, dy); if (l > m) { px = sx + dx / l * m; py = sy + dy / l * m; } };
    lim(0, cy, W); lim(0, H - cy, Math.hypot(W, H)); lim(0, cy, W);
    let nx = W - px, ny = cy - py; const l = Math.hypot(nx, ny), som = r.sh[0], bri = r.sh[1], cae = r.sh[2];
    if (l < 1) { F.A.style.clipPath = ''; F.B.style.display = 'none'; som.hidden = bri.hidden = cae.hidden = true; return; }
    nx /= l; ny /= l; const d = nx * (W + px) / 2 + ny * (cy + py) / 2, rect = [[0, 0], [W, 0], [W, H], [0, H]];
    F.B.style.display = ''; F.A.style.clipPath = poly(corta(rect, [-nx, -ny], -d));
    const fold = corta(rect, [nx, ny], d), clipB = poly(fold.map(p => [W - p[0], p[1]]));
    const a = 1 - 2 * nx * nx, b = -2 * nx * ny, e = 1 - 2 * ny * ny, mat = `matrix(${-a},${-b},${b},${e},${a * W + 2 * d * nx},${b * W + 2 * d * ny})`;
    for (const s of [F.B, bri]) { s.style.transform = mat; s.style.clipPath = clipB; } bri.hidden = som.hidden = false;
    const grad = (vx, vy, val, st) => { const L = Math.abs(W * vx) + Math.abs(H * vy), o = val - (vx * W + vy * H) / 2 + L / 2; return `linear-gradient(${Math.atan2(vx, -vy)}rad,${st.map(([c, q]) => c + ' ' + (o + q).toFixed(1) + 'px').join()})`; };
    const w = Math.min(W * .3, l / 2);
    bri.style.background = grad(-nx, ny, d - nx * W, [['rgba(60,35,30,.30)', 0], ['rgba(255,255,255,.34)', w * .22], ['rgba(70,45,40,.10)', w * .55], ['rgba(70,45,40,.03)', w * 1.300], ['rgba(70,45,40,.13)', Math.max(w * 1.400, l / 2)]]);
    som.style.background = grad(nx, ny, d, [['rgba(50,28,30,.42)', 0], ['rgba(50,28,30,.13)', w * .4], ['rgba(50,28,30,0)', w]]); som.style.clipPath = poly(fold); som.style.transform = '';
    if (r.fino) { cae.hidden = false; r.cae.style.transform = mat; r.cae.style.clipPath = clipB; }
  }
  function suelta() { const r = R; if (r?.F) { cancelAnimationFrame(r.raf); const f = r.F; r.F = null; if (f.fin) { r.base = f.meta; } } }
  function vuela(adelante, ms = 720) {
    const r = R, F = r.F, { W, H } = r, [x0, y0] = F.P, x1 = adelante ? -W : W, y1 = F.cy, t0 = performance.now(), D = Math.max(160, ms * Math.abs(x1 - x0) / (2 * W)), alto = (F.cy ? -1 : 1) * H * .13 * Math.abs(x1 - x0) / (2 * W);
    F.fin = true; F.meta = adelante ? F.b + paso() : F.b; cancelAnimationFrame(r.raf);
    const cuadro = t => {
      if (R !== r || r.F !== F) return; const k = Math.min(1, (t - t0) / D), s = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      dobla(x0 + (x1 - x0) * s, y0 + (y1 - y0) * s + Math.sin(Math.PI * s) * alto, F.cy);
      if (k < 1) r.raf = requestAnimationFrame(cuadro); else { r.F = null; const c = r.base !== F.meta || F.desde !== F.meta; r.base = F.meta; coloca(); if (c) avisa(); refresca(); }
    };
    r.raf = requestAnimationFrame(cuadro);
  }
  function pasar(dir) {
    const r = R; if (!r?.N || !r.vac) return; if (r.F) { const m = r.F.fin && !r.F.ojo; suelta(); coloca(); if (m) avisa(); }
    const b = dir > 0 ? r.base : r.base - paso(); if (b < 0 || b + paso() > tope()) return;
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) { r.base += dir * paso(); coloca(); return avisa(); }
    const F = prepara(b); F.desde = r.base; F.cy = r.H; F.P = [dir > 0 ? r.W : -r.W, r.H]; dobla(...F.P, r.H); vuela(dir > 0);
  }
  /* Arrastre */
  let dr = null;
  const punto = e => { const b = $('rStage').getBoundingClientRect(); return [e.clientX - b.left - (R.doble ? R.W : 0), e.clientY - b.top]; };
  const mapa = p => R.doble ? p : [2 * p[0] - R.W, p[1]];
  function abajo(e) {
    if (!R?.vac || e.button || e.target.closest('button')) return; const [x, y] = punto(e), W = R.W, izq = R.doble ? -W : 0;
    const z = e.pointerType === 'mouse' ? (R.doble ? .08 : .07) : R.doble ? .28 : .2, esq = e.pointerType === 'mouse' && x > W - 64 && (y < 64 || y > R.H - 64), orilla = x > W * (1 - z) || x < izq + W * z || esq; if (e.pointerType === 'mouse') cierraPaneles(); dr = { x: e.clientX, y: e.clientY, orilla, dir: 0, id: e.pointerId, t: performance.now(), marca: e.target.closest('mark')?.dataset.m, lado: x > (R.doble ? 0 : W / 2) ? 1 : -1, cy: y < R.H / 2 ? 0 : R.H };
    if (orilla && e.pointerType === 'mouse') e.preventDefault();
  }
  function mueve(e) {
    if (!R?.vac) return; const r = R;
    if (!dr) { if (e.pointerType === 'mouse' && r.zoom === 1) asoma(e); return; }
    if (e.pointerId !== dr.id) return; const dx = e.clientX - dr.x, dy = e.clientY - dr.y;
    if (!dr.dir) {
      if (r.zoom > 1 && !dr.orilla || Math.hypot(dx, dy) < 7) return; if (e.pointerType === 'mouse' ? !dr.orilla : Math.abs(dy) > Math.abs(dx) || String(getSelection()).length) { dr = null; return; }
      const dir = dx < 0 ? 1 : -1; if (r.F) { const m = r.F.fin && !r.F.ojo; suelta(); coloca(); if (m) avisa(); }
      const b = dir > 0 ? r.base : r.base - paso(); if (b < 0 || b + paso() > tope()) { dr = null; return; }
      dr.dir = dir; $('rSel').hidden = true; prepara(b).desde = r.base; try { $('rStage').setPointerCapture(e.pointerId); } catch { }
    }
    const p = mapa(punto(e)); dr.v = (p[0] - (dr.ux ?? p[0])); dr.ux = p[0]; dobla(Math.max(-r.W, Math.min(r.W, p[0])), p[1], dr.cy);
  }
  function arriba(e) {
    if (!dr || e.pointerId !== dr.id) return; const q = dr; dr = null;
    if (q.dir) { const F = R.F; if (!F) return; const x = F.P[0], v = q.v || 0; return vuela(Math.abs(v) > 6 ? v < 0 : q.dir > 0 ? x < R.W * .45 : x < -R.W * .45, 620); }
    if (e.type === 'pointerup' && q.marca && !String(getSelection()).length && Math.hypot(e.clientX - q.x, e.clientY - q.y) < 7) { const m = lista().find(k => k.id === q.marca); if (m) return editar(m); }
    if (e.type === 'pointerup' && q.orilla && performance.now() - q.t < 450 && !String(getSelection()).length && Math.hypot(e.clientX - q.x, e.clientY - q.y) < 7) pasar(q.lado);
  }
  function asoma(e) {
    const r = R, [x, y] = punto(e), z = 64, cy = y < r.H / 2 ? 0 : r.H, cerca = !e.target.closest?.('button') && !String(getSelection()).length && x > r.W - z && x < r.W + 14 && Math.abs(y - cy) < z && r.base + paso() <= tope();
    if (r.F && !r.F.ojo) return; if (cerca) { if (!r.F || r.F.fin) { suelta(); const F = prepara(r.base); F.ojo = true; F.desde = r.base; } dobla(Math.min(x, r.W - 14), cy ? Math.min(y, r.H - 10) : Math.max(y, 10), cy); }
    else if (r.F?.ojo && !r.F.fin) { r.F.desde = r.base; vuela(false, 500); }
  }

  function cerrar() { const r = R; if (!r) return; if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); suelta(); R = null; turno++; r.doc?.destroy(); for (const u of Object.values(r.urls || {})) URL.revokeObjectURL(u); $('rStage').replaceChildren(); if ($('dR').open) $('dR').close(); r.g.cerrar(); }
  function botones() {
    const h = pref; $('dR').querySelectorAll('[data-tono]').forEach(b => b.tagName === 'BUTTON' && b.setAttribute('aria-pressed', b.dataset.tono === h.tono)); $('rTex').setAttribute('aria-pressed', h.tex); $('rLe').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === h.letra));
    if (R) $('rTam').textContent = R.tipo === 'pdf' ? Math.round(R.zoom * 100) + '%' : (R.fs || '') + ' px';
  }
  function iniciar() {
    const d = $('dR'), st = $('rStage'), fino = matchMedia('(hover:hover) and (pointer:fine)');
    const ab = abrir; api.abrir = async (l, g) => { const p = ab(l, g); R.fino = fino.matches; botones(); return p; };
    d.addEventListener('cancel', e => { e.preventDefault(); cierraPaneles() || cerrar(); }); $('rCerrar').onclick = cerrar; $('rAnt').onclick = () => pasar(-1); $('rSig').onclick = () => pasar(1);
    st.addEventListener('pointerdown', abajo); $('rBox').addEventListener('pointermove', mueve); $('rBox').addEventListener('pointerup', arriba); $('rBox').addEventListener('pointercancel', arriba);
    d.addEventListener('keydown', e => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const k = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key]; if (k) { e.preventDefault(); pasar(k); } });
    $('rRango').oninput = e => { $('rPie').textContent = `Ir a la ${e.target.value} de ${R?.N}`; }; $('rRango').onchange = e => { suelta(); ir(e.target.value - 1); };
    const abre = i => { const h = !$(i).hidden; cierraPaneles(); $(i).hidden = h; return !h; };
    $('rAa').onclick = () => { abre('rAj'); botones(); };
    $('rLis').onclick = () => { if (!R?.vac) return; if (pest === 'idx' && !R.toc?.length) pest = 'apu'; if (abre('rPanel')) panel(); };
    $('rPanel').querySelectorAll('[data-p]').forEach(b => b.onclick = () => { pest = b.dataset.p; panel(); });
    $('rLap').onclick = () => { if (!R?.vac) return; if (!$('rEd').hidden) return cierraPaneles(); editar({ tipo: 'nota' }); };
    d.querySelectorAll('.cx').forEach(b => b.onclick = cierraPaneles);
    const pinceles = (id, fn) => { const c = $(id); for (const k in COL) { const b = mk('button', 'pin'); b.type = 'button'; b.dataset.k = k; b.style.background = COL[k]; b.setAttribute('aria-label', 'Resaltar en ' + NOMC[k].toLowerCase()); b.onclick = () => fn(k); c.append(b); } };
    pinceles('rSc', k => crea(k)); pinceles('rEc', k => { edit = { ...edit, color: k }; colores(); }); $('rSa').onclick = () => crea('mantequilla', true);
    $('rSel').addEventListener('pointerdown', e => e.preventDefault()); $('rSel').addEventListener('mousedown', e => e.preventDefault());
    let ts; document.addEventListener('selectionchange', () => { if (!R) return; clearTimeout(ts); ts = setTimeout(mira, dr ? 260 : 130); });
    d.querySelectorAll('button[data-tono]').forEach(b => b.onclick = () => { pref.tono = b.dataset.tono; guardaPref(); botones(); montar(); });
    ponLetra(); for (const k in LETRAS) { const b = mk('button', '', LETRAS[k].n); b.dataset.k = k; b.style.fontFamily = LETRAS[k].f; b.onclick = () => cambia({ letra: k }); $('rLe').append(b); }
    $('rTex').onclick = () => { pref.tex = !pref.tex; guardaPref(); botones(); montar(); };
    const tam = k => { if (!R) return; if (R.tipo === 'pdf') R.zoom = Math.max(1, Math.min(2.5, R.zoom + k * .25)); else { pref.esc = Math.max(-4, Math.min(8, pref.esc + k)); guardaPref(); } montar().then(botones); };
    $('rMenos').onclick = () => tam(-1); $('rMas').onclick = () => tam(1);
    const fs = $('rFull'); fs.hidden = !document.fullscreenEnabled;
    fs.onclick = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen(); d.close(); d.showModal(); } } catch { fs.hidden = true; } };
    document.addEventListener('fullscreenchange', () => fs.setAttribute('aria-label', document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa'));
    $('rEd').addEventListener('submit', e => { e.preventDefault(); e.stopPropagation(); if (!R || !edit) return; const t = $('rEx').value.trim(); if (edit.tipo === 'resaltado') R.g.cambia(edit.id, { apunte: t, color: edit.color || 'mantequilla' }); else if (edit.id) R.g.cambia(edit.id, { texto: t }); else { const n = $('rEp').hidden ? Math.min(R.base, R.N - 1) : +$('rEp').value, a = inicio(n); R.g.nueva({ ...a, tipo: 'nota', texto: t }); } edit = null; $('rEd').hidden = true; });
    $('rEb').onclick = () => { if (edit?.id) R.g.borra(edit.id); edit = null; $('rEd').hidden = true; };
    let to; new ResizeObserver(() => { clearTimeout(to); to = setTimeout(() => { if (R?.N || R?.caps) montar(); }, 180); }).observe($('rBox'));
  }
  const api = { importar, abrir, cerrar, iniciar, pasar, refresca, COL, LETRAS, TONOS, pref, cambia, muestra, recuerda: (id, b) => { memo.clear(); memo.set(id, b); }, get r() { return R; } };
  return api;
})();
