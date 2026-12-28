/* Web Push: cifrado aes128gcm (RFC 8291) y firma VAPID (RFC 8292) */
const te = new TextEncoder(), EC = { name: 'ECDH', namedCurve: 'P-256' }, ES = { name: 'ECDSA', namedCurve: 'P-256' };
export const a64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const de64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const junta = (...p) => { const r = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { r.set(x, i); i += x.length; } return r; };
const hkdf = async (sal, ikm, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));

export async function creaClave() {
  const k = await crypto.subtle.generateKey(ES, true, ['sign', 'verify']);
  return { publica: a64(await crypto.subtle.exportKey('raw', k.publicKey)), privada: await crypto.subtle.exportKey('jwk', k.privateKey) };
}
export async function firma({ publica, privada }, aud) {
  const k = await crypto.subtle.importKey('jwk', privada, ES, false, ['sign']);
  const t = [{ typ: 'JWT', alg: 'ES256' }, { aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://emmymc.github.io/lumo/' }].map(o => a64(te.encode(JSON.stringify(o)))).join('.');
  return `vapid t=${t}.${a64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, te.encode(t)))}, k=${publica}`;
}
export async function cifra(texto, p256dh, auth) {
  const suya = de64(p256dh), mia = await crypto.subtle.generateKey(EC, true, ['deriveBits']), pub = new Uint8Array(await crypto.subtle.exportKey('raw', mia.publicKey)), sal = crypto.getRandomValues(new Uint8Array(16));
  const comun = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', suya, EC, false, []) }, mia.privateKey, 256));
  const ikm = await hkdf(de64(auth), comun, junta(te.encode('WebPush: info\0'), suya, pub), 32);
  const cek = await hkdf(sal, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), iv = await hkdf(sal, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']), junta(te.encode(texto), new Uint8Array([2])));
  return junta(sal, new Uint8Array([0, 0, 16, 0, pub.length]), pub, new Uint8Array(c));
}
