import type { Asset, Sku, State } from './types'

/* ---------- Code 128, the lines on our own labels ---------- */
const P = '212222,222122,222221,121223,121322,131222,122213,122312,132212,221213,221312,231212,112232,122132,122231,113222,123122,123221,223211,221132,221231,213212,223112,312131,311222,321122,321221,312212,322112,322211,212123,212321,232121,111323,131123,131321,112313,132113,132311,211313,231113,231311,112133,112331,132131,113123,113321,133121,313121,211331,231131,213113,213311,213131,311123,311321,331121,312113,312311,332111,314111,221411,431111,111224,111422,121124,121421,141122,141221,112214,112412,122114,122411,142112,142211,241211,221114,413111,241112,134111,111242,121142,121241,114212,124112,124211,411212,421112,421211,212141,214121,412121,111143,111341,131141,114113,114311,411113,411311,113141,114131,311141,411131,211412,211214,211232'.split(',')
const STOP = '2331112', LOOK = new Map(P.map((p, i) => [p, i]))
export const PATTERNS = P
/* Widths of the bars and gaps, first a bar. Printable signs only. */
export function code128(text: string): number[] {
  const v = [104, ...[...text].map(c => { const n = c.charCodeAt(0) - 32; if (n < 0 || n > 94) throw new Error('This text cannot be a bar code.'); return n })]
  const sum = v.reduce((a, x, i) => a + x * Math.max(1, i), 0) % 103
  return [...[...v, sum].map(i => P[i]).join(''), ...STOP].map(Number)
}
/* ---------- EAN 13, the lines of the factory on the box ---------- */
const L = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'], G = L.map(x => [...x].reverse().join('')), FIRST = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']
export const eanSum = (d: string) => String((10 - [...d.slice(0, 12)].reduce((a, c, i) => a + Number(c) * (i % 2 ? 3 : 1), 0) % 10) % 10)
export const isEan = (x: string) => /^\d{13}$/.test(x) && eanSum(x) === x[12]
export function ean13(d: string): number[] { const f = FIRST[Number(d[0])]; return [...'111', ...[...d.slice(1, 7)].flatMap((c, i) => [...(f[i] === 'L' ? L : G)[Number(c)]]), ...'11111', ...[...d.slice(7)].flatMap(c => [...L[Number(c)]]), ...'111'].map(Number) }

/* ---------- Reading ---------- */
/* Fit measured widths to a whole number of units, and say how far off they were. */
function fit(w: number[], units: number): { s: string; off: number } { const u = w.reduce((a, b) => a + b, 0) / units, n = w.map(x => Math.max(1, Math.min(4, Math.round(x / u)))); return { s: n.join(''), off: Math.max(...w.map((x, i) => Math.abs(x / u - n[i]))) } }
function read128(r: number[], from: number): string | null {
  const v: number[] = []; for (let i = from; i + 6 <= r.length; i += 6) {
    if (v.length > 2 && r.length >= i + 7) { const e = fit(r.slice(i, i + 7), 13); if (e.s === STOP) {
      const sum = v.pop()!; if (v.reduce((a, x, k) => a + x * Math.max(1, k), 0) % 103 !== sum) return null
      let set = v[0], out = '', once = 0
      if (set < 103 || set > 105) return null
      for (const x of v.slice(1)) { const now = once || set; once = 0
        if (now === 105) { if (x < 100) out += String(x).padStart(2, '0'); else if (x === 100) set = 104; else if (x === 101) set = 103; continue }
        if (x < 96) { const c = now === 104 || x < 64 ? x + 32 : x - 64; out += String.fromCharCode(c) } else if (x === 98) once = now === 104 ? 103 : 104; else if (x === 99) set = 105; else if (x === 100) set = 104; else if (x === 101) set = 103 }
      return out || null
    } }
    const g = r.slice(i, i + 6), wide = Math.max(...g), f = fit(g, 11), n = LOOK.get(f.s); if (n === undefined || f.off > 0.48 || wide <= 0) return null
    v.push(n); if (v.length > 60) return null
  }
  return null
}
function readEan(r: number[], from: number): string | null {
  if (r.length < from + 59) return null; const w = r.slice(from, from + 59), u = w.reduce((a, b) => a + b, 0) / 95, one = (i: number) => Math.abs(w[i] / u - 1) < 0.6
  if (![0, 1, 2, 27, 28, 29, 30, 31, 56, 57, 58].every(one)) return null
  let six = '', kind = ''; for (let i = 0; i < 6; i++) { const f = fit(w.slice(3 + i * 4, 7 + i * 4), 7).s, a = L.indexOf(f), b = G.indexOf(f); if (a < 0 && b < 0) return null; six += a >= 0 ? a : b; kind += a >= 0 ? 'L' : 'G' }
  let rest = ''; for (let i = 0; i < 6; i++) { const a = L.indexOf(fit(w.slice(32 + i * 4, 36 + i * 4), 7).s); if (a < 0) return null; rest += a }
  const first = FIRST.indexOf(kind); if (first < 0) return null; const d = first + six + rest; return isEan(d) ? d : null
}
/* One line of a picture, as brightness values. The edges are measured between two points, so a small picture still reads. */
export function readRow(y: ArrayLike<number>): string | null {
  const n = y.length; if (n < 40) return null
  let lo = 255, hi = 0; for (let i = 0; i < n; i++) { if (y[i] < lo) lo = y[i]; if (y[i] > hi) hi = y[i] } if (hi - lo < 40) return null
  /* The light in a photo changes from side to side, so the border between dark and light follows it. */
  const span = Math.max(12, Math.round(n / 14)), mid = (i: number) => { let a = 255, b = 0; for (let j = Math.max(0, i - span); j <= Math.min(n - 1, i + span); j += 2) { if (y[j] < a) a = y[j]; if (y[j] > b) b = y[j] } return b - a < (hi - lo) * 0.3 ? (lo + hi) / 2 : (a + b) / 2 }
  const runs: number[] = []; let dark = false, last = 0, m0 = mid(0)
  for (let i = 1; i < n; i++) { const m = mid(i), a = y[i - 1] - m0, b = y[i] - m, now = b < 0; if (now !== dark) { const x = i - 1 + (a === b ? 0 : Math.min(1, Math.max(0, a / (a - b)))); runs.push(x - last); last = x; dark = now } m0 = m }
  runs.push(n - last)
  /* runs[0] is the light part before the first bar, so bars stand on odd places. */
  const go = (r: number[]) => { for (let i = 1; i < r.length - 20; i += 2) { const quiet = r[i - 1]; if (quiet < r[i] * 2.2) continue; const a = read128(r, i) || readEan(r, i); if (a) return a } return null }
  const back = [...(runs.length % 2 ? runs : [...runs, 0])].reverse()
  return go(runs) || go(back)
}
/* A whole picture: some lines across, then some lines down when the box is held sideways. */
export function readPicture(d: ArrayLike<number>, w: number, h: number): string | null {
  const lum = (x: number, y: number) => { const i = (y * w + x) * 4; return d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 }
  for (const f of [0.5, 0.44, 0.56, 0.38, 0.62, 0.3, 0.7, 0.2, 0.8]) { const y = Math.floor(h * f), r = new Float32Array(w); for (let x = 0; x < w; x++) r[x] = lum(x, y); const t = readRow(r); if (t) return t }
  for (const f of [0.5, 0.4, 0.6, 0.3, 0.7]) { const x = Math.floor(w * f), r = new Float32Array(h); for (let y = 0; y < h; y++) r[y] = lum(x, y); const t = readRow(r); if (t) return t }
  return null
}

/* ---------- What a code means here ---------- */
export type Hit = { sku: Sku } | { asset: Asset }
export function findCode(s: State, text: string): Hit | null {
  const t = text.trim().toUpperCase(), e = /^\d{12}$/.test(t) ? '0' + t : t; if (!t) return null
  const k = s.skus.find(x => x.id.toUpperCase() === t || x.ean === e); if (k) return { sku: k }
  const n = t.replace(/^FA[ -]?/, 'FA '), a = s.assets.find(x => x.id === n); return a ? { asset: a } : null
}
