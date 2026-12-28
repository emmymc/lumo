/* Entrada de Lomo: entrar, crear cuenta y bienvenida.
   Todo lo que habla con el servidor está en `Cuenta`: la de verdad vive en nube.js.
   Sin configuración de Firebase queda esta muestra, que no crea cuentas ni envía correos. */
/* Página de privacidad, términos y cómo borrar la cuenta. Abre en otra pestaña. */
window.LEGAL = 'legal/';
window.Cuenta = window.Nube?.cuenta || {
  muestra: true,
  async enlace(correo) { },          // sendSignInLinkToEmail
  async entrar(correo, clave) { },   // signInWithEmailAndPassword
  async crear(correo, clave) { },    // createUserWithEmailAndPassword
  async olvido(correo) { },          // sendPasswordResetEmail
  async cambiarClave(actual, nueva) { }, // reauthenticateWithCredential y updatePassword
  async cambiarCorreo(correo) { },   // verifyBeforeUpdateEmail
  async salir() { },                 // signOut
  async borrar() { }                 // deleteUser, y borrar sus datos
};
window.Entrada = (() => {
  const $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const FALLAS = { 'auth/invalid-credential': 'El correo o la contraseña no coinciden.', 'auth/email-already-in-use': 'Ya hay una cuenta con ese correo. Entra con ella.', 'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.', 'auth/network-request-failed': 'No hay conexión. Revisa tu internet.' };
  let E = null, cfg = {}, reloj;
  const OJO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.500 12C5 7.500 8.500 5.500 12 5.500s7 2 9.500 6.500c-2.500 4.500-6 6.500-9.500 6.500S5 16.500 2.500 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const campoCorreo = () => `<label>Correo<input id="eCorreo" type="email" inputmode="email" autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc(E.correo)}"></label>`;
  const campoClave = nueva => `<label>Contraseña<span class="clv"><input id="eClave" type="${E.ver ? 'text' : 'password'}" autocomplete="${nueva ? 'new-password' : 'current-password'}"><button type="button" class="ib ln" data-e="ver" aria-pressed="${!!E.ver}" aria-label="Mostrar la contraseña">${OJO}</button></span></label>`;
  const ir = (p, t) => `<button type="button" class="lk" data-e="ir" data-p="${p}">${t}</button>`;
  const PASOS = {
    entrar: () => ({ h: 'Entra a tu librero', c: campoCorreo(), b: 'Envíame un enlace', x: ir('clave', 'Entrar con contraseña'), pie: `¿Primera vez? ${ir('crear', 'Crea tu cuenta')}` }),
    clave: () => ({ h: 'Entra a tu librero', c: campoCorreo() + campoClave(), b: 'Entrar', x: ir('olvido', 'Olvidé mi contraseña') + ir('entrar', 'Mejor envíame un enlace'), pie: `¿Primera vez? ${ir('crear', 'Crea tu cuenta')}` }),
    crear: () => ({ h: 'Crea tu librero', c: campoCorreo() + campoClave(true) + '<p class="regla" id="eRegla">Usa 8 caracteres o más.</p>' + `<p class="acep">Al crear tu cuenta aceptas los <a class="lk" target="_blank" rel="noopener" href="${LEGAL}#terminos">Términos de uso</a> y la <a class="lk" target="_blank" rel="noopener" href="${LEGAL}#privacidad">Política de privacidad</a>.</p>`, b: 'Crear cuenta', x: ir('entrar', 'Prefiero entrar sin contraseña'), pie: `¿Ya tienes cuenta? ${ir('entrar', 'Entra')}` }),
    olvido: () => ({ h: 'Recupera tu contraseña', c: campoCorreo(), b: 'Enviar enlace', x: ir('clave', 'Volver') }),
    correo: () => ({ h: 'Revisa tu correo', p: `${E.para === 'olvido' ? 'Te enviamos un enlace para cambiar tu contraseña a' : 'Te enviamos un enlace para entrar a'} <b>${esc(E.correo)}</b>. Ábrelo en este dispositivo.`, c: '', b: Cuenta.muestra ? 'Abrir el enlace' : E.para === 'olvido' && !Cuenta.correo ? 'Iniciar sesión' : '', x: `<button type="button" class="lk" data-e="otra" id="eOtra"></button>` + ir(E.para === 'olvido' ? 'olvido' : 'entrar', 'Usar otro correo') }),
    nombre: () => ({ h: '¿Cómo te llamas?', c: `<label>Tu nombre<input id="eNombre" autocomplete="given-name" maxlength="40" value="${esc(E.nombre)}"></label>`, b: 'Seguir' }),
    gato: () => ({ h: 'Escoge tu gatito', c: `<div class="gts" role="group" aria-label="Color del gatito">${cfg.gatos(E.gato, 'data-e="gato"')}</div><label>Su nombre<input id="eGato" maxlength="20" autocomplete="off" value="${esc(E.gatoNombre)}"></label>`, b: 'Abrir mi librero' })
  };
  const pose = () => E.p === 'gato' || E.p === 'nombre' || E.p === 'correo' ? 'lee' : document.activeElement?.id === 'eClave' ? E.ver ? 'espia' : 'tapa' : 'mira';
  function escena() { const p = pose(); if (E.pose === p && E.gp === E.gato) return; E.pose = p; E.gp = E.gato; $('eGatito').innerHTML = Arte.gato({ pose: p, hora: 'noche' }); $('eGatito').style.cssText = Arte.pelo(E.gato); }
  function falla(t, id) { $('eFalla').textContent = t || ''; $('dE').querySelectorAll('[aria-invalid]').forEach(i => i.removeAttribute('aria-invalid')); if (id && $(id)) { $(id).setAttribute('aria-invalid', 'true'); $(id).setAttribute('aria-describedby', 'eFalla'); $(id).focus(); } }
  function cuenta() { clearInterval(reloj); let n = 30; const f = () => { const b = $('eOtra'); if (!b) return clearInterval(reloj); b.disabled = n > 0; b.textContent = n > 0 ? `Enviar otra vez en ${n} s` : 'Enviar otra vez'; if (n-- <= 0) clearInterval(reloj); }; f(); reloj = setInterval(f, 1000); }
  function pinta(foco = true) {
    const d = PASOS[E.p]();
    $('eForma').innerHTML = `<h1 tabindex="-1">${d.h}</h1>${d.p ? `<p>${d.p}</p>` : ''}${d.c}<p class="falla" id="eFalla" role="alert"></p>${d.b ? `<button class="b xl" id="eIr">${d.b}</button>` : ''}<div class="mas">${d.x || ''}</div>${d.pie ? `<p class="pie2">${d.pie}</p>` : ''}`;
    $('eMuestra').hidden = !Cuenta.muestra; if (E.p === 'correo') cuenta();
    if (foco) { const i = $('eForma').querySelector('input'); (i && matchMedia('(hover:hover)').matches ? i : $('eForma').querySelector('h1')).focus({ preventScroll: true }); }
    escena();
  }
  const lee = () => { if ($('eCorreo')) E.correo = $('eCorreo').value.trim(); if ($('eNombre')) E.nombre = $('eNombre').value.trim(); if ($('eGato')) E.gatoNombre = $('eGato').value.trim(); };
  async function envia() {
    lee(); const c = $('eClave')?.value || '', p = E.p; falla();
    if ($('eCorreo') && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(E.correo)) return falla(E.correo ? 'Revisa el correo. Debe verse como nombre@correo.com.' : 'Escribe tu correo.', 'eCorreo');
    if (p === 'clave' && !c) return falla('Escribe tu contraseña.', 'eClave');
    if (p === 'crear' && c.length < 8) return falla('La contraseña necesita 8 caracteres o más.', 'eClave');
    const b = $('eIr'); b.disabled = true;
    try {
      if (p === 'entrar') { const r = await Cuenta.enlace(E.correo); if (r?.dentro && !r.nuevo) return fin(); E.para = 'entrar'; E.p = r?.dentro ? 'nombre' : 'correo'; }
      else if (p === 'olvido') { await Cuenta.olvido(E.correo); E.para = 'olvido'; E.p = 'correo'; }
      else if (p === 'clave') { await Cuenta.entrar(E.correo, c); return fin(); }
      else if (p === 'crear') { await Cuenta.crear(E.correo, c); E.p = 'nombre'; }
      else if (p === 'correo') { if (E.para === 'olvido') E.p = 'clave'; else if (cfg.nuevo()) E.p = 'nombre'; else return fin(); }
      else if (p === 'nombre') E.p = 'gato';
      else return fin(true);
      pinta();
    } catch (e) { b.disabled = false; falla(FALLAS[e?.code] || 'No se pudo. Inténtalo de nuevo.', $('eClave') ? 'eClave' : 'eCorreo'); }
  }
  function fin(nuevo) { const o = { correo: E.correo, ...(nuevo ? { nombre: E.nombre, gatoNombre: E.gatoNombre, gatoColor: E.gato } : {}) }; cierra(); cfg.listo(o); }
  function cierra() { clearInterval(reloj); $('dE').close(); }
  function abre(p = 'entrar', t) { const a = cfg.actual(); if ($('dE').open) $('dE').close(); E = { p, correo: Cuenta.correo || '', nombre: a.nombre || '', gato: a.gatoColor || 'tinta', gatoNombre: a.gatoNombre || '' }; $('dE').querySelector('[data-e=cierra]').hidden = obliga(); $('dE').showModal(); pinta(false); $('dE').scrollTop = 0; if (t) falla(t); }
  /* Sin sesión no hay librero que ver: la entrada no se puede cerrar */
  const obliga = () => !Cuenta.muestra && !Cuenta.correo;
  const entro = () => { if ($('dE').open && E?.p === 'correo') cierra(); };
  function iniciar(o) {
    cfg = o; const d = $('dE');
    d.addEventListener('cancel', e => obliga() && e.preventDefault());
    document.addEventListener('keydown', e => e.key === 'Escape' && d.open && obliga() && e.preventDefault(), true);
    d.addEventListener('submit', e => { e.preventDefault(); e.stopPropagation(); envia(); });
    d.addEventListener('click', e => {
      const b = e.target.closest('[data-e]'); if (!b) return; const k = b.dataset.e;
      if (k === 'cierra') cierra();
      else if (k === 'ir') { lee(); E.p = b.dataset.p; E.ver = false; pinta(); }
      else if (k === 'ver') { E.ver = !E.ver; const i = $('eClave'); i.type = E.ver ? 'text' : 'password'; b.setAttribute('aria-pressed', E.ver); b.setAttribute('aria-label', E.ver ? 'Ocultar la contraseña' : 'Mostrar la contraseña'); i.focus(); escena(); }
      else if (k === 'gato') { lee(); E.gato = b.dataset.v; d.querySelectorAll('[data-e=gato]').forEach(x => x.setAttribute('aria-pressed', x === b)); escena(); }
      else if (k === 'otra') (E.para === 'olvido' ? Cuenta.olvido(E.correo) : Cuenta.enlace(E.correo)).then(cuenta, () => falla('No se pudo enviar. Inténtalo de nuevo.'));
    });
    d.addEventListener('focusin', escena); d.addEventListener('focusout', () => setTimeout(() => d.open && escena(), 60));
    d.addEventListener('input', e => { if ($('eFalla')?.textContent) falla(); if (e.target.id === 'eClave' && $('eRegla')) $('eRegla').classList.toggle('ya', e.target.value.length >= 8); });
    d.addEventListener('close', () => { clearInterval(reloj); if (location.hash === '#entrar') location.hash = 'inicio'; });
  }
  return { iniciar, abre, entro };
})();
