/* The group as a small living model. Plain canvas, no 3D library: about 5 KB, so it opens fast on a cheap phone.
   Everything countable comes from the records: floors built, homes taken, shipments on the way, requests waiting. */
export type Spot = 'central' | 'trading' | 'construction' | 'fitness'
export interface Facts { floors: number; built: number; taken: Set<string>; ships: number; up: Record<string, number>; down: Record<string, number> }
type P3 = [number, number, number]; type RGB = [number, number, number]
const hex = (h: string): RGB => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as RGB
const mix = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t) as RGB
const css = (c: RGB, a = 1) => `rgba(${c.map(Math.round).join(',')},${a})`
const sm = (t: number) => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x) }
const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n)), ease = (t: number) => 1 - Math.pow(1 - t, 3)

/* Light through one day: hour, sky top, sky bottom, ground, how bright, how much window light.
   There are two sets, one for each theme. The hour never changes the theme, and the theme never changes the hour. */
type Row = [number, string, string, string, number, number]
const LIGHT: Row[] = [
  [0, '#c4d3dc', '#e3e9ec', '#dbe2e2', 0.9, 0.55], [5, '#c4d3dc', '#ece5e2', '#dce2e1', 0.91, 0.5], [6.5, '#c3d8e1', '#f8e2d2', '#e2e5df', 0.95, 0.25], [8.5, '#cfe2e9', '#f5efe6', '#e6ebe6', 1, 0],
  [13, '#d5e7ec', '#f1f6f3', '#e9efea', 1.04, 0], [16.5, '#cfe0e6', '#f8ecdc', '#ebe9df', 1, 0], [18.3, '#c0d2dd', '#f8d9c0', '#e2dfd6', 0.94, 0.4], [20, '#c0cfdb', '#e9e1e4', '#dce1e2', 0.9, 0.55], [24, '#c4d3dc', '#e3e9ec', '#dbe2e2', 0.9, 0.55],
]
const DARK: Row[] = [
  [0, '#0e191e', '#1b3038', '#2a4249', 0.46, 1], [5, '#101c21', '#23383f', '#2d464e', 0.48, 1], [6.5, '#152930', '#43484a', '#35505a', 0.55, 0.8], [8.5, '#15282f', '#2c4a54', '#39565f', 0.6, 0.6],
  [13, '#162b32', '#2d4e58', '#3b5a63', 0.62, 0.55], [16.5, '#15282f', '#354b52', '#39565f', 0.6, 0.6], [18.3, '#14252c', '#4b4645', '#35505a', 0.55, 0.85], [20, '#111c21', '#1f363e', '#2d464e', 0.5, 1], [24, '#0e191e', '#1b3038', '#2a4249', 0.46, 1],
]
export function light(h: number, n: number) {
  const of = (R: Row[]) => { let i = 0; while (i < R.length - 2 && R[i + 1][0] <= h) i++; const a = R[i], b = R[i + 1], t = clamp((h - a[0]) / (b[0] - a[0])); return { top: mix(hex(a[1]), hex(b[1]), t), bottom: mix(hex(a[2]), hex(b[2]), t), ground: mix(hex(a[3]), hex(b[3]), t), bright: a[4] + (b[4] - a[4]) * t, lamp: a[5] + (b[5] - a[5]) * t } }
  const a = of(LIGHT), b = of(DARK), k = (x: number, y: number) => x + (y - x) * n
  return { top: mix(a.top, b.top, n), bottom: mix(a.bottom, b.bottom, n), ground: mix(a.ground, b.ground, n), bright: k(a.bright, b.bright), lamp: k(a.lamp, b.lamp) }
}
/* The hour in Addis Ababa, wherever the visitor is. Ethiopia is always three hours ahead of UTC. */
export const addis = (t = Date.now()) => (t / 36e5 + 3) % 24

const HUE: Record<Spot, RGB> = { central: hex('#3d5a66'), trading: hex('#3b78c2'), construction: hex('#c98352'), fitness: hex('#1b9a8a') }
const AT: Record<Spot, [number, number]> = { central: [0, 0], trading: [-5.4, 2.5], construction: [1.6, -5.4], fitness: [4.9, 3.1] }
const PATH: Record<string, [number, number][]> = { trading: [[-3.4, 2.5], [0, 2.5], [0, 1.6]], construction: [[1.6, -3.9], [1.6, -0.6], [1.2, -0.6]], fitness: [[3.1, 3.1], [3.1, 0.5], [1.4, 0.5]] }

/* The delivery that repeats: pipes leave the warehouse by truck, the crane lifts them, and the tower gains a floor. */
const ROUND = 17, ROAD: [number, number][] = [[-5.5, 0.55], [-5.6, -4.3], [-1.15, -4.55]]
const road = (t: number): [number, number, number] => { const q = (i: number) => (1 - t) * (1 - t) * ROAD[0][i] + 2 * t * (1 - t) * ROAD[1][i] + t * t * ROAD[2][i], d = (i: number) => 2 * (1 - t) * (ROAD[1][i] - ROAD[0][i]) + 2 * t * (ROAD[2][i] - ROAD[1][i]); return [q(0), q(1), Math.atan2(d(1), d(0))] }
const TREES: [number, number, number][] = [[-7.5, -2.6, 0.9], [-6.9, -3.7, 1.15], [-2.4, -7.2, 1.1], [-1.3, -7.6, 0.85], [-3.5, -6.6, 0.8], [4.6, -6.2, 1.15], [5.6, -5.2, 0.9], [6.5, -4, 1.1], [7.4, -1.2, 0.95], [7.2, 0.2, 1.15], [2.2, 6.9, 1], [0.9, 7.3, 0.8], [-1.6, 7.1, 1.1], [-2.6, 5.4, 0.8], [3.9, -1.9, 0.9], [-2.5, -2.4, 0.85]]
const STARS = Array.from({ length: 46 }, (_, i) => [(i * 0.6180339) % 1, ((i * 0.7548777) % 1) ** 1.4 * 0.62, 0.5 + (i * 0.37) % 1])

export function start(cv: HTMLCanvasElement, opt: { facts: () => Facts; hour: () => number; dark: () => boolean; pick: () => Spot | null; still: boolean; close?: boolean; label: (s: Spot, x: number, y: number) => void; free: () => { x: number; y: number; w: number; h: number } }) {
  const g = cv.getContext('2d')!; let W = 0, H = 0, raf = 0, last = 0, dead = false, yaw = opt.still ? -0.62 : -1.75, spin = 0, drag: number | null = null, born = performance.now(), cam = { x: 0, z: 0, k: opt.still ? 1 : 0.62 }, shown = '', shows = true, was: Facts | null = null
  let sp = Math.sin(0.52), cp = Math.cos(0.52), aim = { x: 0, y: 0 }, lean = { x: 0, y: 0 }; let U = 40, ox = 0, oy = 0, ca = 1, sa = 0, night = opt.dark() ? 1 : 0, L = light(12, night), sun: P3 = [0, 1, 0]
  const pj = ([x, y, z]: P3): [number, number] => { const a = x - cam.x, b = z - cam.z, X = a * ca - b * sa, Z = a * sa + b * ca; return [ox + X * U, oy + (Z * sp - y * cp) * U] }
  const near = (x: number, z: number) => x * sa + z * ca
  const poly = (p: P3[], fill: string, line?: string, w = 1) => { g.beginPath(); p.forEach((q, i) => { const [x, y] = pj(q); if (i) g.lineTo(x, y); else g.moveTo(x, y) }); g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = line || fill; g.lineWidth = line ? w : 0.7; g.stroke() }
  /* a face turned to the sun is lighter; at night everything leans to deep petrol */
  const tone = (c: RGB, n: P3): RGB => { const d = clamp(n[0] * sun[0] + n[1] * sun[1] + n[2] * sun[2]), k = L.bright * (0.7 + 0.42 * d); return mix(mix(c, [255, 255, 255], clamp(k - 0.86) * 0.55), [15, 30, 36], clamp(1 - k)) }
  const seen = (n: P3) => (n[0] * sa + n[2] * ca) * cp + n[1] * sp > 0.001
  function shadow(pts: [number, number][], h: number) {
    if (L.lamp > 0.8) return; const s = pts.concat(pts.map(([x, z]) => [x - sun[0] * h * 1.1, z - sun[2] * h * 1.1])).sort((a, b) => a[0] - b[0] || a[1] - b[1])
    const cr = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (q: [number, number][]) => { const r: [number, number][] = []; for (const p of q) { while (r.length > 1 && cr(r[r.length - 2], r[r.length - 1], p) <= 0) r.pop(); r.push(p) } r.pop(); return r }
    poly([...half(s), ...half([...s].reverse())].map(([x, z]) => [x, 0.01, z] as P3), css([30, 56, 64], 0.1 * (1 - L.lamp)))
  }
  function box(x: number, z: number, w: number, d: number, y: number, h: number, c: RGB, sh = true) {
    const a = x - w / 2, b = x + w / 2, e = z - d / 2, f = z + d / 2, t = y + h
    if (sh && y < 0.05) shadow([[a, e], [b, e], [b, f], [a, f]], h)
    const F: [P3, P3[]][] = [[[1, 0, 0], [[b, y, e], [b, y, f], [b, t, f], [b, t, e]]], [[-1, 0, 0], [[a, y, e], [a, y, f], [a, t, f], [a, t, e]]], [[0, 0, 1], [[a, y, f], [b, y, f], [b, t, f], [a, t, f]]], [[0, 0, -1], [[a, y, e], [b, y, e], [b, t, e], [a, t, e]]], [[0, 1, 0], [[a, t, e], [b, t, e], [b, t, f], [a, t, f]]]]
    for (const [n, p] of F) if (seen(n)) poly(p, css(tone(c, n)))
  }
  /* the same box, turned to any direction */
  function turned(x: number, z: number, th: number, l: number, d: number, y: number, h: number, c: RGB, off = 0) {
    const u = Math.cos(th), v = Math.sin(th), at = (a: number, b: number, k: number): P3 => [x + (a + off) * u - b * v, y + k, z + (a + off) * v + b * u], a = l / 2, b = d / 2
    const F: [P3, P3[]][] = [[[u, 0, v], [at(a, -b, 0), at(a, b, 0), at(a, b, h), at(a, -b, h)]], [[-u, 0, -v], [at(-a, -b, 0), at(-a, b, 0), at(-a, b, h), at(-a, -b, h)]], [[-v, 0, u], [at(-a, b, 0), at(a, b, 0), at(a, b, h), at(-a, b, h)]], [[v, 0, -u], [at(-a, -b, 0), at(a, -b, 0), at(a, -b, h), at(-a, -b, h)]], [[0, 1, 0], [at(-a, -b, h), at(a, -b, h), at(a, b, h), at(-a, b, h)]]]
    for (const [n, p] of F) if (seen(n)) poly(p, css(tone(c, n)))
  }
  const glow = (p: P3, r: number, c: RGB, a: number) => { const [x, y] = pj(p), q = r * U, f = g.createRadialGradient(x, y, 0, x, y, q); f.addColorStop(0, css(c, a)); f.addColorStop(1, css(c, 0)); g.fillStyle = f; g.fillRect(x - q, y - q, q * 2, q * 2) }
  const flat = (x: number, z: number, r: number, a: number) => { const [px, py] = pj([x, 0.01, z]); g.save(); g.translate(px, py); g.scale(1, sp); const f = g.createRadialGradient(0, 0, 0, 0, 0, r * U); f.addColorStop(0, css([20, 44, 52], a)); f.addColorStop(0.55, css([20, 44, 52], a * 0.6)); f.addColorStop(1, css([20, 44, 52], 0)); g.fillStyle = f; g.fillRect(-r * U, -r * U, r * 2 * U, r * 2 * U); g.restore() }
  function sky(hour: number, now: number) {
    const st = night * clamp(L.lamp - 0.5) * 0.95; if (st > 0.02) for (const [a, b, m] of STARS) { g.fillStyle = css([226, 238, 240], st * (0.75 + 0.5 * Math.sin(now / 900 + m * 40)) * m); g.beginPath(); g.arc(a * W, b * H, 0.6 + m * 0.9, 0, 7); g.fill() }
    const disc = (t: number, r: number, c: RGB, halo: number) => { const x = W * (W > 960 && !opt.close ? 0.5 + 0.43 * t : H > W * 1.2 ? 0.34 + 0.6 * t : 0.06 + 0.88 * t), y = H > W * 1.2 ? H * (0.46 - 0.05 * Math.sin(t * Math.PI)) : H * (0.36 - 0.27 * Math.sin(t * Math.PI)), f = g.createRadialGradient(x, y, r * 0.6, x, y, r * 6); f.addColorStop(0, css(c, halo)); f.addColorStop(1, css(c, 0)); g.fillStyle = f; g.fillRect(x - r * 6, y - r * 6, r * 12, r * 12); return [x, y, r] }
    /* Dark mode always has the moon, light mode has the sun by day. The hour only decides where they stand. */
    const day = hour > 5.4 && hour < 19, t = day ? (hour - 5.4) / 13.6 : ((hour + 24 - 19) % 24) / 10.4, sunny = day ? 1 - night : 0, moon = 1 - sunny
    if (sunny > 0.01) { const low = 1 - Math.sin(t * Math.PI), [x, y, r] = disc(t, 24, mix([255, 246, 214], [255, 186, 120], low), 0.5 * sunny); g.fillStyle = css(mix([255, 252, 236], [255, 206, 146], low), 0.95 * sunny); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }
    if (moon > 0.01) { const [x, y] = disc(t, 24, [198, 220, 226], 0.16 * night * moon); g.save(); g.translate(x, y); g.scale(1.4, 1.4); g.fillStyle = css([198, 220, 226], 0.1 * night * moon); g.beginPath(); g.arc(0, 0, 17, 0, 7); g.fill(); g.fillStyle = css(mix([255, 255, 255], [236, 242, 238], night), 0.96 * moon); g.beginPath(); g.arc(0, 0, 17, 0.6, 4.847); g.arc(9, -4, 14.5, 4.23, 1.217, true); g.closePath(); g.fill(); g.restore() }
    for (let i = 0; i < 4; i++) { const w = 90 + i * 34, x = ((i * 0.31 + now / 260000 * (1 + i * 0.3)) % 1.25 - 0.12) * W, y = H * (0.13 + (i * 0.37 % 1) * 0.24), a = 0.42 - 0.37 * night; g.fillStyle = css([255, 255, 255], a); g.beginPath(); g.ellipse(x, y, w, w * 0.13, 0, 0, 7); g.ellipse(x - w * 0.25, y - w * 0.1, w * 0.42, w * 0.15, 0, 0, 7); g.ellipse(x + w * 0.22, y - w * 0.07, w * 0.36, w * 0.12, 0, 0, 7); g.fill() }
  }
  function tree(x: number, z: number, k: number, now: number, up: number) {
    const h = 0.95 * k * up, sway = opt.still ? 0 : Math.sin(now / 1500 + x * 3) * 0.018, leaf = tone(hex('#4f9a78'), [0, 0.5, 0.2]), a = pj([x, 0, z]), b = pj([x + sway, h * 0.5, z]); g.strokeStyle = css(tone([116, 92, 74], [0, 0.4, 0])); g.lineWidth = U * 0.07 * k; g.lineCap = 'round'; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke()
    for (const [dy, r, m] of [[0.55, 0.34, 0], [0.8, 0.27, 0.16], [1, 0.17, 0.3]]) { const [px, py] = pj([x + sway * (1 + dy), h * dy, z]); g.fillStyle = css(mix(leaf, [255, 255, 255], m * L.bright)); g.beginPath(); g.arc(px, py, r * k * up * U, 0, 7); g.fill() }
  }
  function person(x: number, z: number, c: RGB, bob: number) { const y = Math.abs(Math.sin(bob)) * 0.05, a = pj([x, 0.06 + y, z]), b = pj([x, 0.24 + y, z]), h = pj([x, 0.37 + y, z]); g.strokeStyle = css(tone(c, [0, 0.5, 0.4])); g.lineCap = 'round'; g.lineWidth = Math.max(2, U * 0.09); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); g.fillStyle = css(tone([132, 88, 62], [0, 0.6, 0.3])); g.beginPath(); g.arc(h[0], h[1], Math.max(1.3, U * 0.055), 0, 7); g.fill() }
  function truck(p: number, back: boolean, load: boolean) {
    const [x, z, t] = road(p), th = back ? t + Math.PI : t, u = Math.cos(th), v = Math.sin(th); flat(x, z, 0.75, 0.3)
    if (L.lamp > 0.3) poly([[x + u * 0.62 - v * 0.12, 0.02, z + v * 0.62 + u * 0.12], [x + u * 0.62 + v * 0.12, 0.02, z + v * 0.62 - u * 0.12], [x + u * 1.9 + v * 0.55, 0.02, z + v * 1.9 - u * 0.55], [x + u * 1.9 - v * 0.55, 0.02, z + v * 1.9 + u * 0.55]], lamp(0.13 * L.lamp))
    turned(x, z, th, 1.16, 0.4, 0.04, 0.13, [44, 58, 66]); const bed = () => { turned(x, z, th, 0.76, 0.46, 0.17, 0.07, hex('#9fb4bd'), -0.18); if (load) for (const d of [-0.13, 0, 0.13]) turned(x - v * d, z + u * d, th, 0.86, 0.1, 0.24, d ? 0.1 : 0.19, HUE.trading, -0.16) }, cab = () => turned(x, z, th, 0.3, 0.44, 0.17, 0.4, hex('#f2f5f4'), 0.4)
    if (near(u, v) > 0) { bed(); cab() } else { cab(); bed() }
  }
  function drum(x: number, z: number, r: number, y: number, h: number, c: RGB, top?: string) {
    const N = 28, q = Array.from({ length: N }, (_, i) => [Math.cos(i / N * 6.2832), Math.sin(i / N * 6.2832)]); if (y < 0.05 && h > 0.2) shadow(q.map(([a, b]) => [x + a * r, z + b * r]), h)
    q.forEach(([a, b], i) => { const [a2, b2] = q[(i + 1) % N], n: P3 = [(a + a2) / 2, 0, (b + b2) / 2]; if (seen(n)) poly([[x + a * r, y, z + b * r], [x + a2 * r, y, z + b2 * r], [x + a2 * r, y + h, z + b2 * r], [x + a * r, y + h, z + b * r]], css(tone(c, n))) })
    poly(q.map(([a, b]) => [x + a * r, y + h, z + b * r] as P3), top || css(tone(c, [0, 1, 0])))
  }
  /* a lying pipe along x, seen with its open end */
  function tube(x: number, y: number, z: number, len: number, r: number, c: RGB) {
    const e = sa > 0 ? 1 : -1, a = pj([x - len / 2, y, z]), b = pj([x + len / 2, y, z]); g.lineCap = 'butt'
    g.strokeStyle = css(tone(c, [0, 0.2, 0.6])); g.lineWidth = r * 2 * U; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke()
    g.strokeStyle = css(tone(mix(c, [255, 255, 255], 0.4), [0, 1, 0]), 0.85); g.lineWidth = r * 0.5 * U; g.beginPath(); g.moveTo(a[0], a[1] - r * 0.45 * U); g.lineTo(b[0], b[1] - r * 0.45 * U); g.stroke()
    const ring = (k: number) => Array.from({ length: 16 }, (_, i) => [x + e * len / 2, y + Math.sin(i / 16 * 6.2832) * r * k, z + Math.cos(i / 16 * 6.2832) * r * k] as P3)
    poly(ring(1), css(tone(mix(c, [255, 255, 255], 0.3), [0, 0.5, 0]))); poly(ring(0.68), css(tone([34, 62, 74], [0, 0.4, 0])))
  }
  const lamp = (a: number) => css([255, 205, 128], a)

  function warehouse(x: number, z: number, F: Facts, up: number) {
    /* blue is the first colour the dark ground swallows, so at night the walls catch more light */
    const c = mix(HUE.trading, [138, 188, 240], night * 0.62), h = 1.25 * up; box(x, z - 0.3, 3.3, 2, 0, h, mix(c, [255, 255, 255], 0.42 + 0.16 * night))
    if (L.lamp > 0.3) for (const e of [1, -1]) if (seen([e, 0, 0])) for (const d of [-1, -0.45, 0.1]) { const wx = x + e * 1.655; poly([[wx, 0.72 * up, z + d], [wx, 0.72 * up, z + d + 0.38], [wx, 0.98 * up, z + d + 0.38], [wx, 0.98 * up, z + d]], lamp(0.8)) }
    for (let i = 0; i < 3; i++) { const a = x - 1.65 + i * 1.1, e = z - 1.3, f = z + 0.7, y = h, p = 0.5 * up; if (seen([0, 0, 1])) poly([[a, y, f], [a + 1.1, y, f], [a + 1.1, y + p, f]], css(tone(mix(c, [255, 255, 255], 0.36), [0, 0, 1]))); if (seen([0, 0, -1])) poly([[a, y, e], [a + 1.1, y, e], [a + 1.1, y + p, e]], css(tone(c, [0, 0, -1]))); poly([[a, y, e], [a, y, f], [a + 1.1, y + p, f], [a + 1.1, y + p, e]], css(tone(mix(c, [255, 255, 255], 0.16), [-0.4, 0.9, 0]))); if (seen([1, 0, 0])) poly([[a + 1.1, y, e], [a + 1.1, y, f], [a + 1.1, y + p, f], [a + 1.1, y + p, e]], L.lamp > 0.3 ? lamp(0.75) : css(tone([196, 222, 232], [1, 0, 0]))) }
    if (seen([0, 0, 1])) for (const d of [-0.95, 0.15, 1.1]) poly([[x + d - 0.32, 0, z + 0.705], [x + d + 0.32, 0, z + 0.705], [x + d + 0.32, 0.72 * up, z + 0.705], [x + d - 0.32, 0.72 * up, z + 0.705]], L.lamp > 0.3 ? lamp(0.9) : css(tone(mix(c, [20, 40, 60], 0.35), [0, 0, 1])))
    const r = 0.17; for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) tube(x + 0.3, r + row * r * 1.72, z + 1.45 + (i + row / 2) * r * 2, 1.9 * up, r, row % 2 ? mix(c, [255, 255, 255], 0.25) : c)
    for (let i = 0; i < Math.min(4, F.ships); i++) box(x - 1.6 + (i % 2) * 0.02, z + 1.35 + (i % 2) * 0.62, 0.95, 0.46, i > 1 ? 0.42 : 0, 0.42 * up, [hex('#d9a06a'), hex('#8fb3c9'), hex('#6fae9f'), hex('#cfd6cf')][i], i < 2)
  }
  function tower(x: number, z: number, F: Facts, up: number, extra: number, part: number) {
    const w = 1.75, fh = 0.2, n = Math.max(1, Math.round(F.built * up) + (up > 0.98 ? extra : 0)), all = F.floors, c = mix(HUE.construction, [255, 246, 236], 0.52), a = x - w / 2, b = x + w / 2, e = z - w / 2, f = z + w / 2
    box(x, z, w + 0.5, w + 0.5, 0, 0.14, mix(c, [150, 130, 115], 0.4)); box(x, z, w, w, 0.14, (n + part) * fh, c)
    const side: [P3, (u: number, y: number) => P3][] = [[[0, 0, 1], (u, y) => [a + u * w, y, f + 0.004]], [[1, 0, 0], (u, y) => [b + 0.004, y, f - u * w]], [[0, 0, -1], (u, y) => [b - u * w, y, e - 0.004]], [[-1, 0, 0], (u, y) => [a - 0.004, y, e + u * w]]]
    side.forEach(([nn, at], s) => { if (!seen(nn)) return
      for (let i = 1; i <= n; i++) { g.strokeStyle = css(tone(mix(c, [255, 255, 255], 0.5), nn), 0.75); g.lineWidth = Math.max(0.6, U * 0.018); g.beginPath(); g.moveTo(...pj(at(0, 0.14 + i * fh))); g.lineTo(...pj(at(1, 0.14 + i * fh))); g.stroke() }
      const glass = css(tone(hex('#a9cbd6'), nn)), edge = css(tone(mix(HUE.construction, [120, 80, 60], 0.25), nn), 0.55)
      for (let i = 0; i < all; i++) { const y = 0.14 + i * fh, done = i < n, fl = i + 1
        if (!done) { if (up > 0.98) { g.strokeStyle = edge; g.lineWidth = 1; g.beginPath(); g.moveTo(...pj(at(0, y + fh))); g.lineTo(...pj(at(1, y + fh))); for (const u of [0, 0.5, 1]) { g.moveTo(...pj(at(u, y))); g.lineTo(...pj(at(u, y + fh))) } g.stroke() } }
        for (let k = 0; k < 6; k++) { const id = fl + 'ABCDEFGHIJK'[(s % 2 ? 5 : 0) + k], sold = fl > 10 && F.taken.has(id), u = 0.06 + k * 0.152, q: P3[] = [at(u, y + 0.055), at(u + 0.105, y + 0.055), at(u + 0.105, y + 0.155), at(u, y + 0.155)]
          if (done) poly(q, sold && L.lamp > 0.05 ? css(mix(tone(hex('#a9cbd6'), nn), [255, 208, 134], clamp(L.lamp * 1.1))) : glass); else if (sold && up > 0.98) poly(q, css([236, 170, 96], 0.35 + L.lamp * 0.45)) } } })
    /* a warm line runs round the floor that was just finished */
    if (part > 0) { const y = 0.14 + (n + part) * fh, o = 0.02; g.strokeStyle = css([255, 214, 140], 0.95 * Math.sin(part * Math.PI)); g.lineWidth = U * 0.07; g.beginPath(); ([[a - o, y, e - o], [b + o, y, e - o], [b + o, y, f + o], [a - o, y, f + o]] as P3[]).forEach((q, i) => (i ? g.lineTo(...pj(q)) : g.moveTo(...pj(q)))); g.closePath(); g.stroke() }
  }
  const MAST: [number, number] = [0.32, -5.15]
  function crane(F: Facts, up: number, p: number, top: number) {
    const [mx, mz] = MAST, ch = 0.14 + F.floors * 0.2 + 0.85, li = css(tone(hex('#d08a3c'), [0, 0.6, 0.4])), seg = (p: P3, q: P3, wd: number) => { g.strokeStyle = li; g.lineWidth = wd; g.beginPath(); g.moveTo(...pj(p)); g.lineTo(...pj(q)); g.stroke() }
    /* 0.42 to 0.5 hook on, 0.5 to 0.66 lift, 0.66 to 0.76 swing, 0.76 to 0.82 set down, then back */
    const from = Math.atan2(ROAD[2][1] - mz, ROAD[2][0] - mx), to = Math.atan2(-5.4 - mz, 1.6 - mx), turn = sm((p - 0.66) / 0.1) - sm((p - 0.86) / 0.12), th = from + (to - from) * turn, r = 1.6 - 0.3 * turn, hh = ch * up, high = top + 0.45
    const y = p < 0.42 || p > 0.98 ? 0.75 : p < 0.5 ? 0.75 - 0.4 * sm((p - 0.42) / 0.08) : p < 0.66 ? 0.35 + (high - 0.35) * sm((p - 0.5) / 0.16) : p < 0.76 ? high : p < 0.82 ? high - 0.4 * sm((p - 0.76) / 0.06) : p < 0.88 ? high - 0.4 + 0.4 * sm((p - 0.82) / 0.04) : high + (0.75 - high) * sm((p - 0.88) / 0.1)
    for (let k = 0.5; k < hh; k += 0.5) { const w = 0.07, q = Math.round(k * 2) % 2 ? 1 : -1; seg([mx - w * q, k - 0.5, mz], [mx + w * q, k, mz], 0.8) } seg([mx - 0.07, 0, mz], [mx - 0.07, hh + 0.1, mz], Math.max(1, U * 0.028)); seg([mx + 0.07, 0, mz], [mx + 0.07, hh + 0.1, mz], Math.max(1, U * 0.028)); seg([mx, hh, mz], [mx, hh + 0.4, mz], Math.max(1.4, U * 0.04))
    const cx = Math.cos(th), cz = Math.sin(th), tip: P3 = [mx + cx * 2.25, hh, mz + cz * 2.25], tail: P3 = [mx - cx * 0.9, hh, mz - cz * 0.9]; seg(tail, tip, Math.max(1.6, U * 0.05)); seg([mx, hh + 0.4, mz], tip, 1); seg([mx, hh + 0.4, mz], tail, 1); turned(tail[0], tail[2], th, 0.3, 0.24, hh - 0.22, 0.24, [96, 112, 118])
    if (up < 0.98) return; const hx = mx + cx * r, hz = mz + cz * r; seg([hx, hh, hz], [hx, y + 0.24, hz], 1)
    if (p > 0.46 && p < 0.82) { seg([hx, y + 0.24, hz], [hx - 0.32, y + 0.1, hz], 1); seg([hx, y + 0.24, hz], [hx + 0.32, y + 0.1, hz], 1); for (const d of [-0.11, 0, 0.11]) turned(hx, hz + d, 0, 0.86, 0.09, y - 0.08, d ? 0.09 : 0.17, HUE.trading) }
    if (L.lamp > 0.3) glow([mx, hh + 0.45, mz], 0.35, [255, 120, 96], (0.35 + 0.35 * Math.sin(last / 420)) * L.lamp)
  }
  function gym(x: number, z: number, up: number, now: number) {
    const c = HUE.fitness; box(x - 0.2, z - 1, 2.7, 1.15, 0, 0.95 * up, mix(c, [255, 255, 255], 0.5))
    if (seen([0, 0, 1])) for (let i = 0; i < 5; i++) poly([[x - 1.4 + i * 0.5, 0.15, z - 0.42], [x - 1 + i * 0.5, 0.15, z - 0.42], [x - 1 + i * 0.5, 0.75 * up, z - 0.42], [x - 1.4 + i * 0.5, 0.75 * up, z - 0.42]], L.lamp > 0.3 ? lamp(0.85) : css(tone(hex('#9fd0cb'), [0, 0, 1])))
    drum(x + 0.1, z + 0.75, 1.05, 0, 0.16, mix(c, [255, 255, 255], 0.72), css(tone(hex('#54bdb1'), [0, 1, 0])))
    for (let i = 0; i < 3; i++) { const t = opt.still ? 0.3 + i * 0.25 : ((now / 3600 + i / 3) % 1), r = 0.12 + t * 0.82; g.strokeStyle = css([255, 255, 255], (1 - t) * 0.75); g.lineWidth = 1.4; g.beginPath(); for (let j = 0; j <= 30; j++) { const p = pj([x + 0.1 + Math.cos(j / 30 * 6.2832) * r, 0.17, z + 0.75 + Math.sin(j / 30 * 6.2832) * r]); if (j) g.lineTo(...p); else g.moveTo(...p) } g.stroke() }
    /* dumbbell on the roof */
    const y = 0.95 * up + 0.34, disc = (dx: number, r: number, w: number) => tube(x - 0.2 + dx, y, z - 1, w, r, mix(HUE.fitness, [18, 50, 56], 0.35)); disc(0, 0.07, 1.5); for (const d of sa > 0 ? [-0.72, -0.52, 0.52, 0.72] : [0.72, 0.52, -0.52, -0.72]) disc(d, Math.abs(d) > 0.6 ? 0.24 : 0.33, 0.15)
  }
  function steam(x: number, z: number, now: number) { for (let i = 0; i < 7; i++) { const t = opt.still ? (i / 7) : ((now / 4200 + i / 7) % 1), a = i * 2.4; glow([x + Math.cos(a) * 0.45 + Math.sin(now / 1300 + i) * 0.1 * t, 0.25 + t * 1.5, z + Math.sin(a) * 0.35], 0.22 + t * 0.42, [255, 255, 255], Math.sin(t * Math.PI) * (L.lamp > 0.5 ? 0.2 : 0.42)) } }
  function hub(up: number) { const c = HUE.central; drum(0, 0, 1.5, 0, 0.32 * up, mix(c, [255, 255, 255], 0.55)); drum(0, 0, 1.08, 0.32 * up, 0.5 * up, mix(c, [255, 255, 255], 0.12), undefined); drum(0, 0, 0.7, 0.82 * up, 0.62 * up, L.lamp > 0.3 ? mix(hex('#ffcd80'), c, 0.25) : mix(c, [255, 255, 255], 0.7)); drum(0, 0, 0.82, 1.44 * up, 0.08, mix(c, [0, 0, 0], 0.1)) }

  function pipes(F: Facts, now: number) {
    for (const k of ['trading', 'construction', 'fitness']) { const p = PATH[k], c = HUE[k as Spot], draw = (w: number, s: string, dy = 0) => { g.strokeStyle = s; g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); p.forEach(([x, z], i) => { const [a, b] = pj([x, 0.1, z]); if (i) g.lineTo(a, b + dy); else g.moveTo(a, b + dy) }); g.stroke() }
      draw(U * 0.34, css([30, 56, 64], 0.12), U * 0.1); draw(U * 0.3, css(tone(mix(c, [255, 255, 255], 0.2), [0, 0.3, 0.4]))); draw(U * 0.2, css(tone(mix(c, [255, 255, 255], 0.5), [0, 1, 0]))); draw(U * 0.07, css([255, 255, 255], 0.4), -U * 0.05)
      /* water running to the middle */
      g.setLineDash([U * 0.32, U * 0.46]); g.lineDashOffset = opt.still ? 0 : -now / 1000 * U * 0.7; draw(U * 0.09, css(L.lamp > 0.4 ? [190, 232, 236] : [255, 255, 255], 0.55)); g.setLineDash([])
      const len = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1])), tot = len.reduce((a, b) => a + b, 0), at = (t: number) => { let d = t * tot; for (let i = 0; i < len.length; i++) { if (d <= len[i]) return pj([p[i][0] + (p[i + 1][0] - p[i][0]) * d / len[i], 0.12, p[i][1] + (p[i + 1][1] - p[i][1]) * d / len[i]]); d -= len[i] } return pj([p[p.length - 1][0], 0.12, p[p.length - 1][1]]) }
      const dot = (t: number, col: string, r: number) => { const [x, y] = at(clamp(t)); g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }
      /* one bead for each open request going up, one white bead for each instruction coming down */
      const n = Math.min(6, F.up[k] || 0), m = Math.min(6, F.down[k] || 0), T = opt.still ? 0.35 : now / 5200
      for (let i = 0; i < n; i++) dot((T + i / n) % 1, css(L.lamp > 0.4 ? [255, 205, 128] : mix(c, [20, 40, 50], 0.45)), U * 0.095)
      for (let i = 0; i < m; i++) dot(1 - (T * 0.8 + i / m + 0.13) % 1, '#fff', U * 0.075) }
  }
  function frame(now: number) {
    if (dead) return; raf = requestAnimationFrame(frame); if (document.hidden || now - last < 30 || !shows) return; const dt = Math.min(80, now - last); last = now
    if (!cv.isConnected) return // the page is closing
    const goal = opt.dark() ? 1 : 0; night = opt.still || document.documentElement.classList.contains('vt') ? goal : clamp(night + Math.sign(goal - night) * dt / 420)
    const F = opt.facts(), hour = opt.hour(), pick = opt.pick(); if (opt.still) { const f = opt.free(), key = [hour.toFixed(2), night, pick, W, H, yaw.toFixed(3), f.w, f.h, f.y].join(); if (key === shown && F === was) return; shown = key; was = F }
    const age = opt.still ? 9 : (now - born) / 1000, box2 = opt.free()
    L = light(hour, night); const s = clamp((hour - 6) / 12.5) * Math.PI, sx = Math.cos(s), sy = 0.35 + Math.sin(s) * 0.75, m = Math.hypot(sx, sy, 0.45); sun = [sx / m, sy / m, 0.45 / m]
    if (drag === null) { yaw += spin; spin *= 0.92; if (!opt.still && Math.abs(spin) < 0.0004) yaw += (-0.62 + Math.sin(now / 11000) * 0.16 - yaw) * (age < 6 ? 0.045 : 0.006) }
    /* the model leans a little toward the pointer */
    lean.x += (aim.x - lean.x) * 0.06; lean.y += (aim.y - lean.y) * 0.06; const pt = 0.52 + lean.y * 0.05; sp = Math.sin(pt); cp = Math.cos(pt)
    ca = Math.cos(yaw + lean.x * 0.11); sa = Math.sin(yaw + lean.x * 0.11)
    const to = opt.close && pick ? { x: AT[pick][0] * 0.9, z: AT[pick][1] * 0.9, k: { central: 1.3, trading: 1.9, construction: 1.15, fitness: 2 }[pick] } : pick && pick !== 'central' ? { x: AT[pick][0] * 0.2, z: AT[pick][1] * 0.1, k: 1.09 } : { x: 0, z: 0, k: W > 960 ? 1.13 : 1.04 }, q = opt.still ? 1 : 1 - Math.pow(0.0035, dt / 1000); cam.x += (to.x - cam.x) * q; cam.z += (to.z - cam.z) * q; cam.k += (to.k - cam.k) * q
    U = Math.min(box2.w / 17.4, box2.h / 14.6) * cam.k; ox = box2.x + box2.w / 2; oy = box2.y + box2.h * 0.655 + (opt.still ? 0 : Math.sin(now / 2600) * U * 0.05)
    const dpr = cv.width / W; g.setTransform(dpr, 0, 0, dpr, 0, 0); const back = g.createLinearGradient(0, 0, 0, H); for (let i = 0; i <= 6; i++) back.addColorStop(i / 6, css(mix(L.top, L.bottom, ease(i / 6) * 0.35 + i / 6 * 0.65))); g.fillStyle = back; g.fillRect(0, 0, W, H); sky(hour, now)
    /* the ground is one soft plate */
    const plate = (r: number, y: number, c: string) => poly(Array.from({ length: 72 }, (_, i) => [Math.cos(i / 72 * 6.2832) * r, y, Math.sin(i / 72 * 6.2832) * r] as P3), c); { const [cx, cy] = pj([0, -1.5, 0]); g.save(); g.translate(cx, cy); g.scale(1, 0.4); const f = g.createRadialGradient(0, 0, U * 4, 0, 0, U * 9.6); f.addColorStop(0, css([20, 44, 52], 0.26)); f.addColorStop(1, css([20, 44, 52], 0)); g.fillStyle = f; g.fillRect(-U * 10, -U * 10, U * 20, U * 20); g.restore() } for (let i = 5; i > 0; i--) plate(8.6 - i * 0.035, -i * 0.11, css(mix(L.ground, [30, 56, 64], 0.16 + i * 0.035))); plate(8.6, 0, css(L.ground)); plate(7.9, 0.001, css(mix(L.ground, [255, 255, 255], 0.22 * L.bright)))
    /* the running track at the edge, and the road from the warehouse to the site */
    const ring = (r: number, w: number, c: string) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 72; i++) { const q = pj([Math.cos(i / 72 * 6.2832) * r, 0.004, Math.sin(i / 72 * 6.2832) * r]); if (i) g.lineTo(...q); else g.moveTo(...q) } g.stroke() }
    ring(8.22, U * 0.2, css(tone(mix(HUE.fitness, [255, 255, 255], 0.62), [0, 1, 0]), 0.75))
    const lane = (w: number, c: string) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 24; i++) { const [x, z] = road(i / 24), q = pj([x, 0.006, z]); if (i) g.lineTo(...q); else g.moveTo(...q) } g.stroke() }; lane(U * 0.56, css(mix(L.ground, [40, 62, 70], 0.3))); g.setLineDash([U * 0.2, U * 0.24]); lane(U * 0.035, css([255, 255, 255], 0.6)); g.setLineDash([])
    pipes(F, now)
    const grow = (d: number) => (opt.still ? 1 : ease(clamp((age - d) / 1.1))), up = (d: number) => Math.max(0.02, grow(d)), run = opt.still ? 0.3 : Math.max(0, (age - 2.2) / ROUND), p = run % 1, extra = Math.floor(run) % (F.floors - F.built + 1), part = extra < F.floors - F.built ? sm((p - 0.82) / 0.12) : 0, top = 0.14 + (F.built + extra) * 0.2
    for (const [x, z, r] of [[-5.4, 2.4, 2.9], [1.6, -5.4, 2], [4.8, 2.6, 2.6], [0, 0, 2.3]]) flat(x, z, r, 0.17)
    /* everything that stands on the plate, from far to near */
    const all: [number, () => void][] = (Object.keys(AT) as Spot[]).map(k => { const [x, z] = AT[k]; return [near(x, z), () => { if (k === 'central') hub(up(0)); else if (k === 'trading') warehouse(x, z, F, up(0.25)); else if (k === 'construction') tower(x, z, F, up(0.45), extra, part); else { gym(x, z, up(0.65), now); if (age > 2) steam(x + 0.1, z + 0.75, now) } }] })
    all.push([near(...MAST), () => crane(F, up(0.6), opt.still ? 0.62 : p, top)])
    TREES.forEach(([x, z, k], i) => all.push([near(x, z), () => { flat(x, z, 0.42 * k, 0.2); tree(x, z, k, now, up(0.9 + i * 0.05)) }]))
    for (let i = 0; i < 4; i++) { const [x, z, t] = road(0.2 + i * 0.22), lx = x - Math.sin(t) * 0.55, lz = z + Math.cos(t) * 0.55; all.push([near(lx, lz), () => { const a = pj([lx, 0, lz]), b = pj([lx, 0.95 * up(1), lz]); g.strokeStyle = css(tone([90, 108, 116], [0, 0.5, 0.3])); g.lineWidth = Math.max(1, U * 0.035); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); if (L.lamp > 0.3) { glow([lx, 0.95, lz], 0.42, [255, 216, 150], 0.7 * L.lamp); glow([lx, 0.05, lz], 0.7, [255, 212, 140], 0.16 * L.lamp) } }]) }
    if (age > 1.6) { const go = p < 0.1 ? 0 : p < 0.42 ? sm((p - 0.1) / 0.32) : p < 0.55 ? 1 : p < 0.86 ? 1 - sm((p - 0.55) / 0.31) : 0, [x, z] = road(go); all.push([near(x, z), () => truck(go, p > 0.53, p < 0.46)])
      for (const [i, c] of [HUE.fitness, HUE.construction, hex('#d9a441'), HUE.trading].entries()) { const a = i * 1.7 + (opt.still ? 0 : now / 1000 * (0.075 + i * 0.006)), x = Math.cos(a) * 8.22, z = Math.sin(a) * 8.22; all.push([near(x, z), () => person(x, z, c, now / 120 + i)]) }
      for (const [x, z, i] of [[-1.7, -4.05, 0], [-0.55, -3.75, 1], [-4.3, 0.75, 2]]) all.push([near(x, z), () => person(x + (opt.still ? 0 : Math.sin(now / 1900 + i * 2) * 0.16), z, hex('#e0a23c'), now / 420 + i)]) }
    all.sort((a, b) => a[0] - b[0]); for (const [, f] of all) f()
    const TOP: Record<Spot, P3> = { central: [0, 1.75, 0], trading: [AT.trading[0], 2.35, AT.trading[1]], construction: [AT.construction[0], 0.3 + F.floors * 0.2, AT.construction[1]], fitness: [AT.fitness[0], 1.95, AT.fitness[1]] }
    for (const k of Object.keys(AT) as Spot[]) opt.label(k, ...pj(TOP[k]))
  }
  const size = () => { shown = ''; const r = cv.getBoundingClientRect(); W = r.width; H = r.height; const d = Math.min(devicePixelRatio || 1, W < 700 ? 1.5 : 2); cv.width = Math.round(W * d); cv.height = Math.round(H * d) }
  const io = new IntersectionObserver(e => { shows = e[e.length - 1].isIntersecting }); io.observe(cv)
  const ro = new ResizeObserver(size); ro.observe(cv); size()
  const down = (e: PointerEvent) => { drag = e.clientX; cv.setPointerCapture(e.pointerId) }, move = (e: PointerEvent) => { if (drag === null) return; spin = (e.clientX - drag) * -0.006; yaw += spin; drag = e.clientX }, up = () => { drag = null }
  const look = (e: PointerEvent) => { if (e.pointerType === 'mouse') { aim.x = e.clientX / innerWidth * 2 - 1; aim.y = e.clientY / innerHeight * 2 - 1 } }; if (!opt.still) addEventListener('pointermove', look, { passive: true })
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); raf = requestAnimationFrame(frame)
  return () => { dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); removeEventListener('pointermove', look) }
}
