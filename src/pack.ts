import { MAX, sniff } from './files'

/* Makes a photo small enough on the device itself, so it also goes up on a slow line. */
const b64 = (b: Uint8Array) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s) }
export interface Packed { name: string; type: string; size: number; data: string }
export async function pack(f: File): Promise<Packed> {
  const raw = new Uint8Array(await f.arrayBuffer()), kind = sniff(raw)
  if (kind === 'application/pdf') { if (raw.length > MAX) throw new Error(`This PDF is too large. At most ${Math.round(MAX / 1000)} KB, or take a photo of the paper.`); return { name: f.name, type: kind, size: raw.length, data: b64(raw) } }
  let img: ImageBitmap; try { img = await createImageBitmap(f, { imageOrientation: 'from-image' }) } catch { throw new Error('This file cannot be read. Choose a photo (JPEG or PNG) or a PDF.') }
  for (const [side, q] of [[1500, 0.8], [1300, 0.7], [1000, 0.6], [800, 0.5]]) {
    const k = Math.min(1, side / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k)); const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height)
    const b = await new Promise<Blob | null>(r => c.toBlob(r, 'image/jpeg', q)); if (b && b.size <= MAX) { const u = new Uint8Array(await b.arrayBuffer()); img.close(); return { name: f.name.replace(/\.\w{2,5}$/, '') + '.jpg', type: 'image/jpeg', size: u.length, data: b64(u) } }
  }
  throw new Error('This photo is too large.')
}
/* Without a server the content stays in this browser. */
const open = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('dl-files', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
const work = async <T,>(mode: IDBTransactionMode, f: (o: IDBObjectStore) => IDBRequest<T>) => { const d = await open(); try { return await new Promise<T>((ok, no) => { const r = f(d.transaction('f', mode).objectStore('f')); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) }) } finally { d.close() } }
export const keepHere = (key: string, data: string) => work('readwrite', o => o.put(data, key))
export const fromHere = (key: string) => work<string | undefined>('readonly', o => o.get(key))
export const dropHere = (key: string) => work('readwrite', o => o.delete(key))
export const wipeHere = () => work('readwrite', o => o.clear())
