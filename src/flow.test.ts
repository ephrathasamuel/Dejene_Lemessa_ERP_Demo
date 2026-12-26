import { describe, expect, it } from 'vitest'
import { act, RuleError, type Act } from './engine'
import { bal, checks } from './books'
import { bestLot, clients, figures, margins, pieces, forecast, owed, readLines, ready, stage } from './flow'
import { available, role, ROLES, sku, todos } from './rules'
import { seed } from './seed'
import { docs } from './trail'
import { scope } from './scope'
import type { RoleId, State } from './types'

const at = new Date(2026, 11, 28, 14, 0).getTime(), S = () => seed(at), go = (s: State, w: RoleId, a: Act) => { const n = act(s, w, a, at + 1000); act(scope(s, w), w, a, at + 1000); return n }
const no = (s: State, w: RoleId, a: Act, m: RegExp) => { expect(() => go(s, w, a)).toThrow(RuleError); expect(() => go(s, w, a)).toThrow(m) }
const agree = (s: State) => {
  for (const c of checks(s)) expect(Math.abs(c.books - c.work), c.name).toBeLessThanOrEqual(1); for (const e of s.journal) expect(e.lines.reduce((a, l) => a + l[1], 0)).toBe(0)
  for (const k of s.skus) { const l = s.card.filter(c => c.sku === k.id); expect(l.reduce((a, c) => a + c.qty, 0), k.id).toBe(k.stock.wh); expect(l[0].left, k.id).toBe(k.stock.wh); const t = s.lots.filter(x => x.sku === k.id); if (t.length) expect(t.reduce((a, x) => a + x.qty, 0), k.id).toBe(k.stock.wh) }
}
const want = at + 2 * 864e5, order = { t: 'orderNew', id: 'PF 64', place: 'Bole, house 12', want, pay: 'Bank transfer', ref: 'FT99001' }
const rows = (s: State, id: string) => { const o = s.orders.find(x => x.id === id)!; return o.lines.map(l => ({ sku: l.sku, qty: owed(s, o, l.sku), lot: bestLot(s, l.sku, l.qty)?.lot })).filter(r => r.qty) }

describe('sample orders', () => {
  it('start with books, stock cards and lots that agree, at any hour', () => { for (const h of [1, 9, 14, 22]) agree(seed(new Date(2026, 11, 28, h).getTime())) })
  it('stand on every desk', () => { const s = S(); expect(s.orders.map(o => stage(s, o))).toEqual(['money', 'pick', 'load', 'road', 'done', 'done']); for (const w of ['seller', 'showroom', 'fin_trading', 'store', 'dispatch', 'stock'] as RoleId[]) expect(todos(s, w).length, w).toBeGreaterThan(0) })
})
describe('proforma', () => {
  const q = { t: 'quoteNew', customer: 'Sample Shop', phone: '0911 00 11 22', lines: [{ sku: 'MIX01', qty: 10 }], disc: 0 }
  it('checks what is written', () => { no(S(), 'store', q, /Showroom/); no(S(), 'seller', { ...q, phone: '12' }, /phone/); no(S(), 'seller', { ...q, lines: [] }, /at least one/); no(S(), 'seller', { ...q, lines: [{ sku: 'MIX01', qty: 1.5 }] }, /whole/); no(S(), 'seller', { ...q, lines: [...q.lines, ...q.lines] }, /once/); no(S(), 'seller', { ...q, tin: '12' }, /ten digits/) })
  it('sends a large discount to the right person', () => {
    let s = go(S(), 'seller', q); expect(s.quotes[0]).toMatchObject({ status: 'sent', net: 69_000, total: 79_350 }); s = go(S(), 'seller', { ...q, disc: 8 }); const id = s.quotes[0].id; expect(s.quotes[0].status).toBe('boss'); no(s, 'md_trading', { t: 'quoteOk', id, yes: true }, /Supervisor/); no(s, 'seller', { ...order, id }, /not agreed/)
    expect(go(s, 'showroom', { t: 'quoteOk', id, yes: true }).quotes[0]).toMatchObject({ status: 'sent', disc: 8 }); expect(go(s, 'showroom', { t: 'quoteOk', id, yes: false, why: 'Too much for this item' }).quotes[0]).toMatchObject({ status: 'sent', disc: 5 })
    s = go(S(), 'showroom', { ...q, disc: 12 }); no(s, 'showroom', { t: 'quoteOk', id: s.quotes[0].id, yes: true }, /Managing Director/)
  })
  it('ends after seven days and can be renewed at the price of today', () => { let s = S(); s.quotes[0].until = at - 1; no(s, 'seller', order, /ended/); sku(s, 'WC01').price = 25_000; s = go(s, 'seller', { t: 'quoteAgain', id: 'PF 64' }); expect(s.quotes[0].lines[0].price).toBe(25_000); go(s, 'seller', order) })
  it('reads lines from a sheet', () => { const s = S(); expect(readLines(s, 'PPR25\t200\n12 Basin mixer, chrome\nWC01 x4\nwc01 1\nsomething 5\nPPR pipe 3')).toEqual({ lines: [{ sku: 'PPR25', qty: 200 }, { sku: 'MIX01', qty: 12 }, { sku: 'WC01', qty: 5 }], bad: ['something 5', 'PPR pipe 3'] }) })
  it('knows when goods can come', () => { const s = S(); expect(ready(s, 'MIX01', 5).now).toBe(true); expect(ready(s, 'BTH01', 15)).toMatchObject({ now: false, ship: 'SH 2608' }); expect(ready(s, 'BTH01', 900).at).toBeUndefined() })
})
describe('one order, one path', () => {
  it('goes from proforma to a signed slip, and every book agrees', () => {
    let s = S(); const free = available(s, 'wh', 'WC01'), hand = sku(s, 'WC01').stock.wh; s = go(s, 'seller', order); const id = s.orders[0].id, total = s.orders[0].total; expect(available(s, 'wh', 'WC01')).toBe(free - 12); expect(stage(s, s.orders[0])).toBe('money'); agree(s)
    no(s, 'store', { t: 'pick', id, rows: rows(s, id) }, /money/); no(s, 'seller', { t: 'orderPaid', id }, /Finance Head/); s = go(s, 'fin_trading', { t: 'orderPaid', id }); expect(-bal(s, 'trading', '2220')).toBeGreaterThanOrEqual(total); no(s, 'fin_trading', { t: 'orderPaid', id }, /does not wait/); agree(s)
    no(s, 'dispatch', { t: 'pick', id, rows: rows(s, id) }, /Warehouse Keeper/); no(s, 'store', { t: 'pick', id, rows: [{ sku: 'WC01', qty: 13 }] }, /still open/); s = go(s, 'store', { t: 'pick', id, rows: rows(s, id) }); expect(stage(s, s.orders[0])).toBe('load'); expect(sku(s, 'WC01').stock.wh).toBe(hand); const d = s.trips[0].id
    no(s, 'store', { t: 'tripSend', id: d, truck: 'Truck 2', driver: 'Kassahun', checked: true }, /Dispatch/); no(s, 'dispatch', { t: 'tripSend', id: d, truck: 'Truck 2', driver: 'Kassahun' }, /Count the goods/); no(s, 'dispatch', { t: 'tripSend', id: d, truck: 'Pickup', driver: 'Dawit', checked: true }, /at most/); no(s, 'dispatch', { t: 'tripSend', id: d, truck: 'Truck 1', driver: 'Girma', checked: true }, /still on the road/)
    s = go(s, 'dispatch', { t: 'tripSend', id: d, truck: 'Truck 2', driver: 'Kassahun', checked: true }); expect(sku(s, 'WC01').stock.wh).toBe(hand - 12); expect(available(s, 'wh', 'WC01')).toBe(free - 12); expect(s.card[0].doc).toBe(d); agree(s)
    const done = { t: 'tripDone', id: d, broken: [2, 0, 0, 0], receiver: 'Marta, reception', slip: 'SL 500' }; no(s, 'dispatch', { ...done, slip: 'SL 0412' }, /already used/); no(s, 'dispatch', { ...done, broken: [13, 0, 0, 0] }, /broken/); s = go(s, 'dispatch', done); let o = s.orders[0]; expect(stage(s, o)).toBe('pick'); expect(owed(s, o, 'WC01')).toBe(2); expect(o.billed).toBeLessThan(total); expect(s.invoices[0].total).toBe(o.billed); agree(s)
    s = go(s, 'store', { t: 'pick', id, rows: rows(s, id) }); s = go(s, 'dispatch', { t: 'tripSend', id: s.trips[0].id, truck: 'Customer car', driver: 'AA 2 11223', checked: true }); s = go(s, 'dispatch', { ...done, id: s.trips[0].id, broken: [0], slip: 'SL 501' }); o = s.orders[0]; expect(o).toMatchObject({ status: 'done', billed: total }); expect(available(s, 'wh', 'WC01')).toBe(free - 14); agree(s)
    expect(docs(s).find(x => x.id === id)!.stops.every(x => x.state === 'done')).toBe(true)
  })
  it('gives credit only inside the limit, open orders included', () => {
    let s = S(); const mk = (customer: string, n: number) => { s = go(s, 'seller', { t: 'quoteNew', customer, phone: '0911001122', lines: [{ sku: 'MIX01', qty: n }], disc: 0 }); return s.quotes[0].id }, c = { ...order, pay: 'Credit', ref: undefined }
    no(s, 'seller', c, /registered customers/); let id = mk('Sample Hardware Shop, Adama', 1); no(s, 'seller', { ...c, id }, /days late/); id = mk('Sample Hotel Project', 190); no(s, 'seller', { ...c, id }, /credit limit/); id = mk('Sample Hotel Project', 100); s = go(s, 'seller', { ...c, id }); expect(stage(s, s.orders[0])).toBe('pick')
  })
  it('does not mix two tile lots without asking', () => {
    let s = S(); const id = 'SO 74', a = { t: 'pick', id, rows: [{ sku: 'TIL60', qty: 200, lot: 'T60 07' }, { sku: 'TIL60', qty: 60, lot: 'T60 09' }] }; no(s, 'store', { t: 'pick', id, rows: [{ sku: 'TIL60', qty: 10 }] }, /Choose the lot/); no(s, 'store', a, /differ in colour/); s = go(s, 'store', { ...a, mix: true }); expect(s.trips[0].mix).toBe(true); no(s, 'store', { t: 'pick', id, rows: rows(s, id) }, /loaded first/)
    s = go(s, 'dispatch', { t: 'tripSend', id: s.trips[0].id, truck: 'Truck 2', driver: 'Kassahun', checked: true }); expect(s.lots.find(l => l.lot === 'T60 09')!.qty).toBe(1700); expect(stage(s, s.orders.find(o => o.id === id)!)).toBe('pick'); agree(s)
  })
  it('can be stopped before anything moves', () => { let s = go(S(), 'seller', { t: 'orderStop', id: 'SO 75', why: 'The clinic waits for its budget' }); expect(available(s, 'wh', 'PPR32')).toBeGreaterThan(available(S(), 'wh', 'PPR32')); no(s, 'fin_trading', { t: 'orderPaid', id: 'SO 75' }, /does not wait/); no(S(), 'seller', { t: 'orderStop', id: 'SO 73', why: 'No more needed' }, /picked or on the road/); agree(s) })
  it('never sends picked goods to a showroom', () => { const s = S(); sku(s, 'WC01').stock.wh = 4; s.trips.push({ id: 'DN 1', order: 'SO 74', at, status: 'picked', lines: [{ sku: 'WC01', qty: 2 }] }); sku(s, 'HDPE63').stock.wh = 5000; no(s, 'store', { t: 'moveSend', id: 'TR 311' }, /Not enough/) })
})
describe('inventory control', () => {
  it('works out the figures', () => { const f = figures(S()); for (const x of f) { expect(x.free + x.kept, x.k.id).toBe(x.hand); expect(x.point).toBeGreaterThanOrEqual(x.k.min) } expect(f.filter(x => x.cls === 'A').length).toBeGreaterThan(0); expect(f.find(x => x.k.id === 'TEE25')!.slow).toBe(true); expect(f.find(x => x.k.id === 'BTH01')!.state).toBe('low'); expect(f.some(x => x.order > 0)).toBe(true); expect(forecast(S(), 'PPR25').pts).toHaveLength(91) })
  it('counts blind, closes small differences and asks for large ones', () => {
    let s = go(S(), 'stock', { t: 'countAsk', rows: ['MIX01', 'WC01'] }); const id = s.counts[0].id, m = sku(s, 'MIX01').stock.wh, w = sku(s, 'WC01').stock.wh; no(s, 'stock', { t: 'countAsk', rows: ['WC01'] }, /already being/); no(s, 'stock', { t: 'countDo', id, rows: [1, 1] }, /Warehouse Keeper/); no(s, 'store', { t: 'countDo', id, rows: [1] }, /every item/)
    s = go(s, 'store', { t: 'countDo', id, rows: [m - 1, w - 3] }); no(s, 'store', { t: 'countOk', id, note: 'Lost' }, /Inventory Controller/); no(s, 'stock', { t: 'countOk', id }, /reason/); s = go(s, 'stock', { t: 'countOk', id, note: 'One was given as a sample' }); expect(sku(s, 'MIX01').stock.wh).toBe(m - 1); expect(sku(s, 'WC01').stock.wh).toBe(w); expect(s.reqs[0]).toMatchObject({ type: 'stock_adjust', by: 'stock', status: 'waiting' }); agree(s)
    s = go(s, 'md_trading', { t: 'decide', id: s.reqs[0].id, how: 'approve' }); expect(sku(s, 'WC01').stock.wh).toBe(w - 3); agree(s)
  })
  it('asks the import officer once', () => { const s = go(S(), 'stock', { t: 'reorder', sku: 'BTH01', qty: 40 }); expect(s.tasks[0]).toMatchObject({ to: 'importer', status: 'sent' }); no(s, 'stock', { t: 'reorder', sku: 'BTH01', qty: 40 }, /already has/) })
  it('writes shipments and transfers on the card', () => { let s = S(); const h = s.ships[0]; s = go(s, 'store', { t: 'shipCount', id: h.id, good: h.lines.map(l => l.qty), broken: h.lines.map(() => 0) }); agree(s); s = go(s, 'store', { t: 'moveSend', id: 'TR 311' }); agree(s) })
})
describe('margins and customers', () => {
  it('compares each product with the target, now and after the next ship', () => { const s = S(), M = margins(s); expect(M).toHaveLength(17); for (const x of M) { expect(x.state === 'below', x.k.id).toBe(x.now < 0.22); expect((x.price - Math.max(x.k.cost, x.next?.cost || 0)) / x.price).toBeGreaterThanOrEqual(0.22 - 1e-9); const p = pieces(s, x.k.id); if (p) expect(p.parts.reduce((a, v) => a + v[1], 0), x.k.id).toBeCloseTo(p.unit, 4) } })
  it('expects the cost that the count then gives', () => { const s = S(), h = s.ships[0], id = h.lines[0].sku, e = margins(s).find(x => x.k.id === id)!.next!.cost, n = go(s, 'store', { t: 'shipCount', id: h.id, good: h.lines.map(l => l.qty), broken: h.lines.map(() => 0) }); expect(sku(n, id).cost).toBe(e) })
  it('keeps one record for each customer', () => { const C = clients(S()); expect(new Set(C.map(c => c.name)).size).toBe(C.length); expect(C.find(c => c.name === 'Sample Builder Two')!.bought).toBeGreaterThan(0); expect(C.some(c => c.name === 'Walk in')).toBe(false) })
})
it('has 50 jobs', () => { expect(ROLES).toHaveLength(50); expect(role('stock').home).toBe('/inventory') })
