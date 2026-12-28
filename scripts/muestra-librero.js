/* Librero de muestra para las fotos de la página de invitación: libros conocidos, nada de una cuenta real.
   Se inyecta en lugar de nube.js, sin conectarse a Firebase. */
(() => {
  const h = new Date(), dia = n => { const d = new Date(h.getFullYear(), h.getMonth(), h.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const L = {}, l = (id, titulo, autor, genero, estado, paginas, x = {}) => L[id] = { titulo, autor, genero, estado, paginas, formato: 'Físico', unidad: 'pag', pagina: 0, color: Object.keys(L).length % 8, ts: Object.keys(L).length, ...x };
  l('emma', 'Emma', 'Jane Austen', 'Clásico', 'leyendo', 474, { pagina: 212, inicio: dia(12) });
  l('dracula', 'Drácula', 'Bram Stoker', 'Terror', 'leyendo', 418, { pagina: 96, inicio: dia(5) });
  l('moby', 'Moby Dick', 'Herman Melville', 'Aventura', 'porleer', 635);
  l('esp', 'Grandes esperanzas', 'Charles Dickens', 'Clásico', 'porleer', 544);
  l('quijote', 'Don Quijote', 'Miguel de Cervantes', 'Clásico', 'leyendo', 863, { pagina: 340, inicio: dia(40) });
  l('jane', 'Jane Eyre', 'Charlotte Brontë', 'Romance', 'leyendo', 532, { pagina: 61, inicio: dia(3) });
  l('mujer', 'Mujercitas', 'Louisa May Alcott', 'Juvenil', 'porleer', 449);
  l('orgullo', 'Orgullo y prejuicio', 'Jane Austen', 'Romance', 'leido', 432, { pagina: 432, inicio: dia(48), fin: dia(30), rating: 5, fav: true });
  l('franken', 'Frankenstein', 'Mary Shelley', 'Terror', 'leido', 280, { pagina: 280, inicio: dia(70), fin: dia(55), rating: 5 });
  l('1984', '1984', 'George Orwell', 'Distopía', 'leido', 328, { pagina: 328, inicio: dia(110), fin: dia(92), rating: 4 });
  l('alicia', 'Alicia en el país de las maravillas', 'Lewis Carroll', 'Fantasía', 'leido', 192, { pagina: 192, inicio: dia(150), fin: dia(141), rating: 4 });
  l('sherlock', 'Estudio en escarlata', 'Arthur Conan Doyle', 'Misterio', 'leido', 176, { pagina: 176, inicio: dia(190), fin: dia(181), rating: 5, fav: true });
  l('cumbres', 'Cumbres borrascosas', 'Emily Brontë', 'Clásico', 'deseo', 416, { precio: 14.99, prioridad: 'pronto', tienda: 'Librería' });
  l('dorian', 'El retrato de Dorian Gray', 'Oscar Wilde', 'Clásico', 'deseo', 272, { precio: 11.5, prioridad: 'pronto' });
  l('tesoro', 'La isla del tesoro', 'R. L. Stevenson', 'Aventura', 'deseo', 304, { precio: 12.95, prioridad: 'algun' });
  l('verne', 'Veinte mil leguas de viaje submarino', 'Julio Verne', 'Aventura', 'deseo', 480, { precio: 16, prioridad: 'algun' });
  const N = {}, n = (tipo, texto, libro, pagina) => N['n' + Object.keys(N).length] = { tipo, texto, libro, pagina, ts: Date.now() - Object.keys(N).length * 864e5 };
  n('frase', 'Es una verdad universalmente reconocida que un hombre soltero, dueño de una gran fortuna, necesita una esposa.', 'orgullo', 1);
  n('nota', 'Volver al capítulo de la carta. Ahí cambia todo.', 'orgullo', 203);
  n('frase', 'No tengo miedo, y por eso soy poderoso.', 'franken', 188);
  const J = {}; let p = 212; for (let i = 0; i < 9; i++) { const k = [22, 14, 31, 18, 26, 9, 34, 17, 20][i]; J['j' + i] = { libro: 'emma', fecha: dia(i), de: p - k, a: p, ts: Date.now() - i * 864e5 }; p -= k; }
  const X = { perfil: { nombre: 'Ana', tema: 'claro', color: 'vino', gatoNombre: 'Tinta', gatoColor: 'tinta' }, metas: { ['y' + h.getFullYear()]: 12 } };
  const T = { libros: L, notas: N, diario: J, ajustes: X };
  const db = { doc: () => ({ set: async () => { }, update: async () => { }, delete: async () => { } }), collection: c => ({ onSnapshot: ok => { const docs = Object.entries(T[c]).map(([id, v]) => ({ id, data: () => v })); setTimeout(() => ok({ docs, size: docs.length, metadata: { fromCache: false } }), 0); } }) };
  window.claude = { use: async k => k === 'db' ? db : k === 'assets' ? { upload: async () => ({}), delete: async () => { } } : null };
})();
