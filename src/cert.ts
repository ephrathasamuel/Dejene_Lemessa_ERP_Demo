import { newKey, sign, type Pub } from './cert-core'
import type { RoleId, State } from './types'
import type { Act } from './engine'

/* The private key stays in this browser and cannot be read out, not even by this page. */
interface Kept { role: RoleId; key: CryptoKey; pub: Pub }
const mem = new Map<RoleId, Kept>()
const db = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('dl-group-keys', 1); r.onupgradeneeded = () => r.result.createObjectStore('k', { keyPath: 'role' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
async function keep(k: Kept) { mem.set(k.role, k); try { const d = await db(); d.transaction('k', 'readwrite').objectStore('k').put(k) } catch { /* this visit only */ } }
async function find(role: RoleId): Promise<Kept | undefined> {
  if (mem.has(role)) return mem.get(role)
  try { const d = await db(); return await new Promise(ok => { const r = d.transaction('k').objectStore('k').get(role); r.onsuccess = () => ok(r.result); r.onerror = () => ok(undefined) }) } catch { return undefined }
}
const live = (s: State, who: RoleId, x: string) => s.keys.find(k => k.role === who && k.jwk.x === x && k.status === 'valid' && k.to > s.now)
export async function signFor(s: State, who: RoleId, text: string, send: (a: Act) => Promise<State | null>) {
  if (!globalThis.crypto?.subtle) throw new Error('Signing needs a secure address that starts with https.')
  let k = await find(who), c = k && live(s, who, k.pub.x)
  if (!k || !c) { const n = await newKey(); k = { role: who, key: n.key, pub: n.pub }; await keep(k); const after = await send({ t: 'keyNew', jwk: k.pub }); c = after ? live(after, who, k.pub.x) : undefined }
  if (!c) throw new Error('The certificate could not be made. Try again.')
  return { serial: c.serial, value: await sign(k.key, text) }
}
