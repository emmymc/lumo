/* Conexión de Lomo con Firebase: cuentas, datos y archivos.
   La app pide sus servicios con claude.use('db' | 'assets' | 'downloads'), igual que en el artifact; aquí los da Firebase.

   users/{uid}/libros, notas, diario, ajustes   los datos
   users/{uid}/archivos/{id}                    { tipo, bytes, partes, d }  portadas y libros subidos
   users/{uid}/archivos/{id}/partes/{n}         { d }  pedazos de los que no caben en un documento
   Los archivos van en Firestore y no en Storage para seguir en el plan gratis. */
window.Nube = (() => {
  const prueba = ['localhost', '127.0.0.1'].includes(location.hostname) && /[?&]emulador\b/.test(location.search);
  const cfg = prueba ? { apiKey: 'demo', projectId: 'demo-lomo', appId: 'demo' } : window.FIREBASE_CONFIG;
  if (!cfg?.apiKey) return null;
  firebase.initializeApp(cfg);
  const auth = firebase.auth(), fs = firebase.firestore();
  auth.languageCode = 'es';
  fs.settings({ ignoreUndefinedProperties: true, merge: true });
  if (prueba) { auth.useEmulator('http://127.0.0.1:9099', { disableWarnings: true }); fs.useEmulator('127.0.0.1', 8081); }
  const guardado = fs.enablePersistence({ synchronizeTabs: true }).catch(() => {}); // sin esto funciona igual, pero no sin internet

  const PARTE = 900 * 1024, TOPE = 32 * 1048576, COLS = ['libros', 'notas', 'diario', 'ajustes'];
  const PIX = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  const error = code => Object.assign(Error(code), { code });
  const base = () => { if (!auth.currentUser) throw error('auth/no-current-user'); return fs.doc('users/' + auth.currentUser.uid); };
  /* Firestore guarda primero en el dispositivo y confirma después. Sin internet la confirmación no llega: no la esperamos. */
  const confirma = p => { p.catch(() => {}); return navigator.onLine ? Promise.race([p, new Promise(r => setTimeout(r, 4000))]) : Promise.resolve(); };

  /* ---------- sesión ---------- */
  let entro, supo, habia = false, saliendo = null;
  const lista = new Promise(r => entro = r), estado = new Promise(r => supo = r);
  auth.onAuthStateChanged(u => {
    if (u) { habia = true; entro(u); }
    else if (habia) { habia = false; if (!saliendo) limpia(); }
  });
  /* Al cerrar sesión no queda nada de la cuenta en este dispositivo */
  async function limpia() {
    try { await fs.terminate(); await fs.clearPersistence(); } catch { }
    try { const l = JSON.parse(localStorage.lomo || '{}'); delete l.perfil; delete l._p; localStorage.lomo = JSON.stringify(l); } catch { }
    location.reload();
  }
  async function cierra(fin) {
    saliendo = true;
    try { await fin(); } catch (e) { saliendo = null; throw e; }
    await limpia(); return new Promise(() => {});
  }

  /* Enlace del correo: se completa al abrir la página */
  const porEnlace = auth.isSignInWithEmailLink(location.href) ? location.href : null;
  const sinEnlace = () => history.replaceState(null, '', location.pathname + (prueba ? '?emulador' : ''));
  async function completa(correo) {
    const r = await auth.signInWithEmailLink(correo, enlace);
    enlace = null; sinEnlace(); try { delete localStorage.lomoCorreo; } catch { }
    return !!r.additionalUserInfo?.isNewUser;
  }
  let enlace = porEnlace;
  /* Botón «Continuar» de la página de Firebase, después de guardar la contraseña nueva: vuelve a Lomo listo para entrar */
  const vuelta = () => ({ url: location.origin + location.pathname + (prueba ? '?emulador&clave' : '?clave') });
  (async () => {
    await new Promise(r => { const q = auth.onAuthStateChanged(() => { q(); r(); }); });
    if (enlace && auth.currentUser) { enlace = null; sinEnlace(); }
    let correo = ''; try { correo = localStorage.lomoCorreo || ''; } catch { }
    if (enlace && correo) try { return supo({ dentro: true, nuevo: await completa(correo) }); }
      catch { enlace = null; sinEnlace(); return supo({ falla: 'Ese enlace ya se usó o venció. Pide otro.' }); }
    const clave = /[?&]clave\b/.test(location.search); if (clave) sinEnlace();
    supo(enlace ? { falla: 'Escribe tu correo otra vez para terminar de entrar.' } : { dentro: !!auth.currentUser, clave });
  })();

  const clave = () => auth.currentUser?.providerData.some(p => p.providerId === 'password');
  /* Un solo aviso para correo o contraseña equivocados, sin decir cuál */
  const junta = p => p.catch(e => { throw ['auth/wrong-password', 'auth/user-not-found', 'auth/invalid-login-credentials'].includes(e.code) ? error('auth/invalid-credential') : e; });
  const confirmaClave = c => junta(auth.currentUser.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(auth.currentUser.email, c)));
  const cuenta = {
    muestra: false, lista, estado,
    token: () => auth.currentUser.getIdToken(),
    get correo() { return auth.currentUser?.email || ''; },
    get conClave() { return !!clave(); },
    /* Devuelve { dentro, nuevo } si había un enlace abierto esperando el correo */
    async enlace(correo) {
      if (enlace) return { dentro: true, nuevo: await completa(correo) };
      await auth.sendSignInLinkToEmail(correo, { url: location.origin + location.pathname + (prueba ? '?emulador' : ''), handleCodeInApp: true });
      try { localStorage.lomoCorreo = correo; } catch { }
    },
    async entrar(correo, c) { await junta(auth.signInWithEmailAndPassword(correo, c)); },
    async crear(correo, c) { await auth.createUserWithEmailAndPassword(correo, c); },
    /* No decimos si el correo tiene cuenta o no */
    async olvido(correo) { try { await auth.sendPasswordResetEmail(correo, vuelta()); } catch (e) { if (e.code !== 'auth/user-not-found') throw e; } },
    async cambiarClave(actual, nueva) { await confirmaClave(actual); await auth.currentUser.updatePassword(nueva); },
    async cambiarCorreo(correo) { await auth.currentUser.verifyBeforeUpdateEmail(correo, vuelta()); },
    salir: () => cierra(async () => {
      await window.Avisos?.quitar();
      if (navigator.onLine) await Promise.race([fs.waitForPendingWrites(), new Promise(r => setTimeout(r, 5000))]);
      await auth.signOut();
    }),
    /* Primero confirma quién es, para no dejar la cuenta a medio borrar */
    borrar: c => cierra(async () => {
      if (clave()) await confirmaClave(c);
      else if (Date.now() - Date.parse(auth.currentUser.metadata.lastSignInTime) > 4 * 60000) throw error('auth/requires-recent-login');
      const b = base();
      if (window.Avisos?.activo || (await b.collection('ajustes').doc('perfil').get()).data()?.avisoPush) await Avisos.borrar();
      for (const a of (await b.collection('archivos').get({ source: 'server' })).docs) await quita(a.ref, a.data().partes);
      for (const k of COLS) { const ds = (await b.collection(k).get({ source: 'server' })).docs; for (let i = 0; i < ds.length; i += 400) { const w = fs.batch(); ds.slice(i, i + 400).forEach(d => w.delete(d.ref)); await w.commit(); } }
      await b.delete(); await auth.currentUser.delete();
    })
  };

  /* ---------- datos ---------- */
  const db = {
    doc: r => { const d = base().collection(r.split('/')[0]).doc(r.split('/')[1]); return { set: v => confirma(d.set(v)), update: v => confirma(d.update(v)), delete: () => confirma(d.delete()) }; },
    collection: c => ({ onSnapshot: (ok, mal) => base().collection(c).onSnapshot({ includeMetadataChanges: true }, ok, e => { if (!saliendo) mal(e); }) })
  };

  /* ---------- archivos ---------- */
  const bytes = u => firebase.firestore.Blob.fromUint8Array(u);
  async function quita(ref, partes = 0) { for (let i = 0; i < partes; i++) await ref.collection('partes').doc(String(i)).delete(); await ref.delete(); }
  const archivos = {
    async upload(blob, { type, id } = {}) {
      if (blob.size > TOPE) throw error('too_large');
      if (!navigator.onLine) throw error('store_unavailable');
      const ref = id ? base().collection('archivos').doc(id) : base().collection('archivos').doc(), u = new Uint8Array(await blob.arrayBuffer()), tipo = type || blob.type, n = u.length > PARTE ? Math.ceil(u.length / PARTE) : 0;
      try {
        for (let i = 0; i < n; i++) await ref.collection('partes').doc(String(i)).set({ d: bytes(u.slice(i * PARTE, (i + 1) * PARTE)) });
        await ref.set({ tipo, bytes: u.length, partes: n, ...(n ? {} : { d: bytes(u) }) });
      } catch (e) { quita(ref, n).catch(() => {}); throw error(e.code === 'resource-exhausted' ? 'quota_or_state' : 'store_unavailable'); }
      if (/^image\//.test(tipo)) fotos.set(ref.id, URL.createObjectURL(blob));
      return { id: ref.id };
    },
    async delete(id) { const ref = base().collection('archivos').doc(id), d = await ref.get(); if (d.exists) await quita(ref, d.data().partes); }
  };
  async function leer(id) {
    const ref = base().collection('archivos').doc(id), d = await ref.get();
    if (!d.exists) throw Error('No encontré el archivo. Puede que haya que subirlo otra vez.');
    const { tipo, partes, d: uno } = d.data();
    if (!partes) return new Blob([uno.toUint8Array()], { type: tipo });
    const ps = await Promise.all(Array.from({ length: partes }, (_, i) => ref.collection('partes').doc(String(i)).get()));
    if (ps.some(p => !p.exists)) throw Error('El archivo está incompleto. Hay que subirlo otra vez.');
    return new Blob(ps.map(p => p.data().d.toUint8Array()), { type: tipo });
  }
  /* Portadas: la primera vez se piden y la app se vuelve a dibujar cuando llegan */
  const fotos = new Map; let aviso = () => {}, tm;
  function foto(id) {
    if (fotos.has(id)) return fotos.get(id);
    fotos.set(id, PIX);
    lista.then(() => leer(id)).then(b => fotos.set(id, URL.createObjectURL(b)), () => fotos.set(id, null)).then(() => { clearTimeout(tm); tm = setTimeout(aviso, 30); });
    return PIX;
  }

  const descargas = { async save({ filename, data }) { const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); } };
  window.claude = { use: async n => { await guardado; await lista; return { db, assets: archivos, downloads: descargas }[n] || null; } };
  return { cuenta, leer, foto, alLlegar: f => aviso = f };
})();
