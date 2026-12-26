import { available, bossOf, DAY, dayKey, landed, saleNets, sku } from './rules'
import type { Order, QLine, Quote, RoleId, Shipment, Sku, State, Trip } from './types'

/* From the first proforma to the signed slip, and every figure of the warehouse.
   Everything is counted from the records. Nobody keeps a second list. */
export const QUOTE_DAYS = 7, COUNT_MAX = 20_000, LEAD = 75, FAR = 30 // sample settings
export const TRUCKS = [{ id: 'Pickup', kg: 1000, driver: 'Dawit M.' }, { id: 'Truck 1', kg: 4000, driver: 'Girma T.' }, { id: 'Truck 2', kg: 10000, driver: 'Kassahun B.' }]
export const OWN = 'Customer car'
/* Place in the warehouse, how many make one box or bundle, and the weight of one unit. Sample values. */
export const WH: Record<string, { bin: string; box: number; kg: number }> = {
  PPR20: { bin: 'A 01', box: 25, kg: 0.7 }, PPR25: { bin: 'A 02', box: 20, kg: 1.1 }, PPR32: { bin: 'A 03', box: 10, kg: 1.7 }, UPVC50: { bin: 'A 05', box: 10, kg: 2.6 }, UPVC110: { bin: 'A 06', box: 5, kg: 9.5 }, HDPE63: { bin: 'Yard 1', box: 100, kg: 0.7 },
  ELB25: { bin: 'B 01', box: 100, kg: 0.02 }, TEE25: { bin: 'B 02', box: 80, kg: 0.03 }, WC01: { bin: 'C 01', box: 1, kg: 38 }, BAS01: { bin: 'C 02', box: 1, kg: 24 }, BTH01: { bin: 'C 04', box: 1, kg: 32 }, SUI01: { bin: 'C 05', box: 1, kg: 110 },
  MIX01: { bin: 'B 06', box: 10, kg: 1.6 }, SHW01: { bin: 'B 07', box: 5, kg: 3.2 }, TIL60: { bin: 'D 01', box: 1.44, kg: 21 }, TIL30: { bin: 'D 03', box: 1.26, kg: 17 }, WPR20: { bin: 'E 01', box: 1, kg: 20 },
}
/* Items added later carry their own place, box and weight. */
export const whOf = (s: State, id: string) => { const k = s.skus.find(x => x.id === id); return WH[id] ?? { bin: k?.bin || '', box: k?.box || 1, kg: k?.kg || 0 } }
export const kgOf = (s: State, l: { sku: string; qty: number }[]) => Math.round(l.reduce((a, x) => a + x.qty * whOf(s, x.sku).kg, 0))
export const boxes = (s: State, id: string, n: number) => Math.ceil(n / whOf(s, id).box - 1e-9)
export const RETURN_DAYS = 14, KEEP_MAX = 5 // sample settings: days to bring goods back, and the most of a home price that is kept after a cancellation

/* ---------- Proforma ---------- */
export function sum(lines: QLine[], disc: number) { const net = Math.round(lines.reduce((a, l) => a + l.qty * l.price, 0) * (1 - disc / 100)); return { net, total: Math.round(net * 1.15) } }
export const expired = (s: State, q: Quote) => q.status === 'sent' && q.until < s.now
/* When can the customer have it: now, or with which shipment. */
export function ready(s: State, id: string, qty: number): { now: boolean; free: number; at?: number; ship?: string } {
  const free = available(s, 'wh', id); if (free >= qty) return { now: true, free }
  let have = free; for (const x of coming(s, id)) { have += x.qty; if (have >= qty) return { now: false, free, at: x.at, ship: x.ship } }
  return { now: false, free }
}
/* Lines pasted from a sheet or a message: "PPR25 200", "200 Basin mixer", one on each line. */
export function readLines(s: State, text: string): { lines: { sku: string; qty: number }[]; bad: string[] } {
  const lines: { sku: string; qty: number }[] = [], bad: string[] = [], flat = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
  for (const raw of text.split(/\r?\n/)) {
    const row = raw.trim(); if (!row) continue
    const parts = row.split(/[\t;,]+|\s+/).filter(Boolean), clean = (p: string) => p.replace(/^x|x$/gi, ''), i = [parts.length - 1, 0].find(j => /^\d+$/.test(clean(parts[j] || '')) && parts.length > 1) ?? -1, qty = Number(clean(parts[i] || '')), name = flat(parts.filter((_, j) => j !== i).join(' '))
    const near = name ? s.skus.filter(k => flat(k.name).includes(name)) : [], k = s.skus.find(x => flat(x.id) === name) || s.skus.find(x => flat(x.name) === name) || (near.length === 1 ? near[0] : undefined)
    if (!k || i < 0 || qty < 1) { bad.push(row); continue }
    const old = lines.find(l => l.sku === k.id); if (old) old.qty += qty; else lines.push({ sku: k.id, qty })
  }
  return { lines, bad }
}

/* ---------- Order ---------- */
export type Stage = 'money' | 'pick' | 'load' | 'road' | 'done' | 'stopped'
export const STAGE: Record<Stage, string> = { money: 'Money', pick: 'To pick', load: 'To load', road: 'On the road', done: 'Delivered', stopped: 'Stopped' }
export const trips = (s: State, o: { id: string }) => s.trips.filter(t => t.order === o.id)
const inTrip = (t: Trip[], id: string, st: Trip['status'][]) => t.filter(x => st.includes(x.status)).reduce((a, x) => a + x.lines.filter(l => l.sku === id).reduce((b, l) => b + l.qty, 0), 0)
/* What still has to be picked. Broken or missing goods come back into this number by themselves. */
export const owed = (s: State, o: Order, id: string) => { const l = o.lines.find(x => x.sku === id)!; return Math.max(0, l.qty - l.got - inTrip(trips(s, o), id, ['picked', 'road'])) }
export function stage(s: State, o: Order): Stage {
  if (o.status !== 'open') return o.status; if (!o.ok) return 'money'
  const t = trips(s, o); if (t.some(x => x.status === 'picked')) return 'load'; if (o.lines.some(l => owed(s, o, l.sku) > 0)) return 'pick'; return 'road'
}
export const DESK: Record<Stage, RoleId | undefined> = { money: 'fin_trading', pick: 'store', load: 'dispatch', road: 'dispatch', done: undefined, stopped: undefined }
/* Goods promised to orders and still inside the warehouse. */
export const forOrders = (s: State, id: string) => s.orders.filter(o => o.status === 'open').reduce((a, o) => { const l = o.lines.find(x => x.sku === id); return l ? a + Math.max(0, l.qty - l.got - inTrip(trips(s, o), id, ['road'])) : a }, 0)
export const picked = (s: State, id: string, lot?: string) => s.trips.filter(t => t.status === 'picked').reduce((a, t) => a + t.lines.filter(l => l.sku === id && (!lot || l.lot === lot)).reduce((b, l) => b + l.qty, 0), 0)
export const roadGoods = (s: State) => s.trips.filter(t => t.status === 'road').reduce((a, t) => a + t.lines.reduce((b, l) => b + l.qty * sku(s, l.sku).cost, 0), 0)
export const creditOpen = (s: State, name: string) => s.orders.filter(o => o.status === 'open' && o.pay === 'Credit' && o.customer === name).reduce((a, o) => a + o.total - o.billed, 0)
/* What a customer may still owe us: the limit less the debt, the open orders and the counter sales that wait for a discount. */
export const creditRoom = (s: State, c: State['customers'][0], skip?: string) => c.limit - c.balance - creditOpen(s, c.name) - s.sales.filter(x => x.status === 'waiting' && x.id !== skip && x.customer === c.name && ['Credit', 'Cheque'].includes(x.method)).reduce((a, x) => a + x.total, 0)
export const advances = (s: State) => s.orders.filter(o => o.pay !== 'Credit' && o.ok && (o.status !== 'stopped' || (o.back && !o.back.paid))).reduce((a, o) => a + o.total - o.billed, 0)
export const onRoad = (s: State, truck: string) => truck !== OWN && s.trips.some(t => t.status === 'road' && t.truck === truck)
export const lotsOf = (s: State, id: string) => s.lots.filter(l => l.sku === id && l.qty > 0)
/* The first lot that can fill the whole line alone. Tiles of two lots can differ in colour and size. */
export const bestLot = (s: State, id: string, n: number, used?: string) => { const l = lotsOf(s, id).map(x => ({ ...x, free: x.qty - picked(s, id, x.lot) })), keep = l.find(x => x.lot === used); return keep || l.filter(x => x.free >= n).sort((a, b) => a.free - b.free)[0] || l.sort((a, b) => b.free - a.free)[0] }

/* ---------- Figures of the warehouse ---------- */
export const coming = (s: State, id: string) => s.ships.filter(h => h.stage < 8).flatMap(h => h.lines.filter(l => l.sku === id).map(l => ({ ship: h.id, qty: l.qty, at: Math.max(h.eta, s.now + (h.stage === 7 ? 0 : 3) * DAY) }))).sort((a, b) => a.at - b.at)
export const useDay = (s: State, id: string) => s.card.filter(c => c.sku === id && c.qty < 0 && /^(TR|DN)/.test(c.doc) && c.at > s.now - 30 * DAY).reduce((a, c) => a - c.qty, 0) / 30
export interface Fig { k: Sku; hand: number; kept: number; free: number; rooms: number; road: number; come: number; next?: { ship: string; qty: number; at: number }; use: number; days: number; point: number; order: number; bin: string; boxes: number; kg: number; value: number; cls: 'A' | 'B' | 'C'; last?: number; slow: boolean; counted?: number; due: boolean; state: 'out' | 'low' | 'order' | 'ok' }
const EVERY = { A: 30, B: 60, C: 90 }
export function figures(s: State): Fig[] {
  const f = s.skus.map(k => {
    const hand = k.stock.wh, free = available(s, 'wh', k.id), c = coming(s, k.id), come = c.reduce((a, x) => a + x.qty, 0), use = useDay(s, k.id), point = Math.round(k.min + use * LEAD), last = s.card.find(x => x.sku === k.id && x.qty < 0)?.at
    const road = s.moves.filter(m => m.status === 'dispatched').reduce((a, m) => a + m.lines.filter(l => l.sku === k.id).reduce((b, l) => b + l.qty, 0), 0) + s.trips.filter(t => t.status === 'road').reduce((a, t) => a + t.lines.filter(l => l.sku === k.id).reduce((b, l) => b + l.qty, 0), 0)
    const lack = free + come < point
    return { k, hand, kept: hand - free, free, rooms: Object.entries(k.stock).reduce((a, [l, n]) => a + (l === 'wh' ? 0 : n), 0), road, come, next: c[0], use, days: use ? Math.floor(free / use) : Infinity, point, order: lack ? Math.ceil(point + use * 30 - free - come) : 0, bin: whOf(s, k.id).bin, boxes: boxes(s, k.id, hand), kg: Math.round(hand * whOf(s, k.id).kg), value: hand * k.cost, cls: 'C' as Fig['cls'], last, slow: hand > 0 && (!last || last < s.now - FAR * DAY), counted: s.counted[k.id], due: false, state: (!free ? 'out' : free < k.min ? 'low' : lack ? 'order' : 'ok') as Fig['state'] }
  })
  /* A items carry the first 80% of the money that moves, B the next 15%. */
  const all = f.reduce((a, x) => a + x.use * x.k.cost, 0) || 1; let run = 0
  for (const x of [...f].sort((a, b) => b.use * b.k.cost - a.use * a.k.cost)) { x.cls = run / all < 0.8 ? 'A' : run / all < 0.95 ? 'B' : 'C'; run += x.use * x.k.cost; x.due = !s.counts.some(c => c.status !== 'closed' && c.rows.some(r => r.sku === x.k.id)) && s.now - (x.counted || 0) > EVERY[x.cls] * DAY }
  return f
}
/* Free stock for the next 90 days when sales go on as in the last 30 and the ships arrive as planned. */
export function forecast(s: State, id: string, n = 90) {
  const use = useDay(s, id), c = coming(s, id); let have = available(s, 'wh', id), out: number | undefined; const pts = [{ d: 0, n: have }]
  for (let d = 1; d <= n; d++) { have = Math.max(0, have - use); for (const x of c) if (Math.ceil((x.at - s.now) / DAY) === d || (d === 1 && x.at <= s.now)) have += x.qty; if (have <= 0 && out === undefined && use > 0) out = d; pts.push({ d, n: Math.round(have) }) }
  return { pts, out, use, come: c.map(x => ({ ...x, d: Math.max(1, Math.ceil((x.at - s.now) / DAY)) })) }
}
export function service(s: State) {
  const done = s.trips.filter(t => t.status === 'done' && t.gotAt! > s.now - 30 * DAY), full = done.filter(t => t.lines.every(l => !l.broken)), time = done.filter(t => { const o = s.orders.find(x => x.id === t.order); return o && dayKey(t.gotAt!) <= dayKey(o.want) }), rows = s.counts.filter(c => c.status === 'closed').flatMap(c => c.rows)
  return { trips: done.length, full: full.length, time: time.length, rows: rows.length, right: rows.filter(r => r.sys === r.got).length }
}
export const mine = (s: State, who: RoleId, o: Order) => { const d = DESK[stage(s, o)]; return d === who }
export const leads = (who: RoleId) => who.startsWith('showroom') || who === 'md_trading' || bossOf(who) === null

/* ---------- Margin: which products still earn enough after freight, duty and exchange rate ---------- */
export interface Margin { k: Sku; now: number; next?: { ship: string; unit: number; cost: number; share: number; at: number }; price: number; sold: number; profit: number; state: 'good' | 'soon' | 'below' }
export function margins(s: State): Margin[] {
  const TARGET = s.control.goals.margin / 100
  const sold: Record<string, [number, number]> = {}, add = (id: string, net: number, cost: number) => { const x = (sold[id] ||= [0, 0]); x[0] += net; x[1] += net - cost }
  for (const x of s.sales) if (x.status === 'done') for (const l of saleNets(s, x)) add(l.sku, l.net, l.qty * sku(s, l.sku).cost)
  for (const t of s.trips) if (t.status === 'done' && t.gotAt! > s.now - 30 * DAY) { const o = s.orders.find(x => x.id === t.order)!; for (const l of t.lines) { const p = o.lines.find(x => x.sku === l.sku)!.price; add(l.sku, (l.got! - (l.back || 0)) * p * (1 - o.disc / 100), (l.got! - (l.back || 0)) * sku(s, l.sku).cost) } }
  return s.skus.filter(k => k.price > 0).map(k => {
    const now = (k.price - k.cost) / k.price, h = s.ships.filter(x => x.stage < 8 && x.lines.some(l => l.sku === k.id)).sort((a, b) => a.eta - b.eta)[0]; let next: Margin['next']
    if (h) { const r = landed(s, h).rows.find(x => x.k.id === k.id)!, have = Object.values(k.stock).reduce((a, b) => a + b, 0), cost = Math.round((have * k.cost + r.cost) / (have + r.l.qty)); next = { ship: h.id, unit: Math.round(r.unit), cost, share: (k.price - cost) / k.price, at: Math.max(h.eta, s.now) } }
    return { k, now, next, price: Math.ceil(Math.max(k.cost, next?.cost || 0) / (1 - TARGET) / 10) * 10, sold: Math.round(sold[k.id]?.[0] || 0), profit: Math.round(sold[k.id]?.[1] || 0), state: (now < TARGET ? 'below' : next && next.share < TARGET ? 'soon' : 'good') as Margin['state'] }
  }).sort((a, b) => Math.min(a.now, a.next?.share ?? 1) - Math.min(b.now, b.next?.share ?? 1))
}
/* What one piece cost on its way here, part by part. */
export function pieces(s: State, id: string): { ship: Shipment; parts: [string, number][]; unit: number } | undefined {
  const h = [...s.ships].filter(x => x.lines.some(l => l.sku === id)).sort((a, b) => b.stage - a.stage)[0]; if (!h) return
  const c = landed(s, h), r = c.rows.find(x => x.k.id === id)!, vol = c.rows.reduce((a, x) => a + x.vol, 0), n = r.l.good ?? r.l.qty, ins = c.ins * r.goods / c.goods
  return { ship: h, unit: r.unit, parts: [['Goods from the supplier', r.goods / n], ['Sea freight', c.freight * r.vol / vol / n], ['Insurance', ins / n], ['Customs duty', r.duty / n], ['Surtax', r.surtax / n], ['Port, transport and bank', c.local * r.vol / vol / n]] }
}
/* ---------- One record for each customer ---------- */
export interface Client { name: string; phone: string; tin?: string; credit?: State['customers'][0]; orders: Order[]; quotes: Quote[]; bought: number; open: number; last: number; won: number; asked: number } // bought: the last 30 days
export function clients(s: State): Client[] {
  const names = [...new Set([...s.customers.map(c => c.name), ...s.quotes.map(q => q.customer), ...s.sales.filter(x => x.customer !== 'Walk in').map(x => x.customer)])]
  return names.map(name => {
    const orders = s.orders.filter(o => o.customer === name), quotes = s.quotes.filter(q => q.customer === name), shop = s.sales.filter(x => x.customer === name && x.status === 'done' && x.at > s.now - 30 * DAY), end = quotes.filter(q => q.status === 'won' || q.status === 'lost')
    const card = s.customers.find(c => c.name === name); return { name, phone: card?.phone || quotes[0]?.phone || '', tin: card?.tin || quotes.find(q => q.tin)?.tin, credit: card, orders, quotes, bought: orders.filter(o => o.at > s.now - 30 * DAY).reduce((a, o) => a + o.billed, 0) + shop.reduce((a, x) => a + x.total, 0) - s.backs.filter(b => b.customer === name && b.status === 'credited').reduce((a, b) => a + b.total, 0), open: orders.filter(o => o.status === 'open').reduce((a, o) => a + o.total - o.billed, 0), last: Math.max(0, ...orders.map(o => o.at), ...quotes.map(q => q.at), ...shop.map(x => x.at)), won: end.filter(q => q.status === 'won').length, asked: end.length }
  }).sort((a, b) => b.bought + b.open - a.bought - a.open)
}
