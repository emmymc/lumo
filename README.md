# Lomo

Librero personal en español: estantes, lector de PDF y EPUB, notas, compras y estadísticas.
La app se publica con **GitHub Pages** y guarda los datos en **Firebase** (plan gratis).

## Carpetas
| Ruta | Qué es |
|---|---|
| `docs/` | La app (lo que publica GitHub Pages) |
| `docs/firebase-config.js` | Configuración de Firebase. En `null`, abre en modo de muestra y no guarda nada |
| `docs/nube.js` | Conexión con Firebase: cuentas, datos y archivos |
| `docs/invitacion/` | Página para invitar a descargar Lomo, con su tarjeta y su código QR |
| `desktop/`, `android/` | Instaladores de Mac, Windows y Android. Abren la app publicada |
| `avisos/` | Envía los recordatorios a su hora (Cloudflare Workers, plan gratis) |
| `docs/legal/` | Privacidad, términos y cómo borrar la cuenta |
| `firebase/firestore.rules` | Reglas de seguridad: cada persona solo ve lo suyo |
| `tests/` | Pruebas automáticas con los emuladores de Firebase |

## Publicar
1. GitHub: Settings → Pages → Deploy from a branch → `main`, carpeta `/docs`.
2. Firebase → Authentication: activar correo y contraseña, y el vínculo del correo. En dominios autorizados, agregar `emmymc.github.io`.
3. Firebase → Firestore: crear la base de datos y pegar las reglas de `firebase/firestore.rules`.

## Invitación e instaladores
- **Página:** `https://emmymc.github.io/lumo/invitacion/`. Muestra los pasos según el aparato de quien la abre.
- **Imágenes e iconos:** `npm run invitacion` rehace la tarjeta, las fotos de la app y todos los iconos a partir de `docs/invitacion/icono.svg`.
- **Instaladores:** el flujo **Apps** de GitHub Actions los hace y los publica en Releases cuando algo de `desktop/` o `android/` cambia en `main`.

## Recordatorios
- `avisos/` corre en Cloudflare cada minuto y manda la notificación a los aparatos donde se activó. Su dirección va en `AVISOS_URL`, en `docs/firebase-config.js`; en `null`, la app dice que todavía no se envían.
- **Publicar:** Cloudflare → Workers & Pages → Create application → GitHub → `lumo`, con nombre `lomo-avisos` y carpeta raíz (Root directory) `avisos`. Después se actualiza solo con cada cambio en `main`.
- No usa claves que haya que copiar: la de envío se crea sola y queda guardada en Cloudflare.
- El plan gratis permite unas 50 notificaciones por minuto. Los instaladores (Android, Mac, Windows) todavía no reciben avisos; el navegador y la pantalla de inicio del iPhone, sí.
- Prueba: `cd avisos && npm ci && npm test`.

## Archivos subidos
Portadas y libros van en Firestore, partidos en pedazos de 900 KB, para no necesitar Storage ni tarjeta. Máximo 32 MB por archivo y 1 GB en total en el plan gratis.

## Desarrollo
```
npm install
npm run serve      # http://127.0.0.1:8080
npm test           # abre los emuladores y corre las pruebas
npm run version    # siempre antes de subir cambios: así cada navegador carga los archivos nuevos
```
