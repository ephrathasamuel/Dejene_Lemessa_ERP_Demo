/* Real public key signing (ECDSA P-256, SHA-256). The certificates are test ones made inside this demonstration. */
const enc = (t: string) => new TextEncoder().encode(t), ALG = { name: 'ECDSA', namedCurve: 'P-256' }, SIG = { name: 'ECDSA', hash: 'SHA-256' }
const to64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const from64 = (t: string) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
export type Pub = { kty: string; crv: string; x: string; y: string }
export async function verify(jwk: Pub, text: string, value: string) {
  try { const k = await crypto.subtle.importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y }, ALG, false, ['verify']); return await crypto.subtle.verify(SIG, k, from64(value), enc(text)) } catch { return false }
}
export const sign = async (key: CryptoKey, text: string) => to64(await crypto.subtle.sign(SIG, key, enc(text)))
export async function newKey() { const p = await crypto.subtle.generateKey(ALG, false, ['sign', 'verify']) as CryptoKeyPair, j = await crypto.subtle.exportKey('jwk', p.publicKey); return { key: p.privateKey, pub: { kty: j.kty!, crv: j.crv!, x: j.x!, y: j.y! } } }
