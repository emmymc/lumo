/* Comprueba la sesión de Firebase: devuelve el id de la persona, o null */
import { de64 } from './push.js';
const LLAVES = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
let ks = null, hasta = 0;
async function llave(kid) {
  if (!ks || Date.now() > hasta) {
    const r = await fetch(LLAVES); if (!r.ok) throw Error('llaves ' + r.status);
    ks = (await r.json()).keys; hasta = Date.now() + 1000 * Math.max(60, +(/max-age=(\d+)/.exec(r.headers.get('cache-control') || '')?.[1] || 3600));
  }
  return ks.find(k => k.kid === kid);
}
export async function quienEs(token, env) {
  try {
    const [h, p, s] = String(token).split('.'), lee = x => JSON.parse(new TextDecoder().decode(de64(x))), c = lee(h), d = lee(p), ya = Date.now() / 1000;
    if (d.aud !== env.PROYECTO || d.iss !== 'https://securetoken.google.com/' + env.PROYECTO || !(d.exp > ya) || !(d.iat < ya + 300) || !d.sub || typeof d.sub !== 'string') return null;
    if (env.EMULADOR) return d.sub; // solo en las pruebas: el emulador de Firebase no firma
    if (c.alg !== 'RS256') return null;
    const k = await llave(c.kid); if (!k) return null;
    const pub = await crypto.subtle.importKey('jwk', k, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    return await crypto.subtle.verify('RSASSA-PKCS1-v1_5', pub, de64(s), new TextEncoder().encode(h + '.' + p)) ? d.sub : null;
  } catch { return null; }
}
