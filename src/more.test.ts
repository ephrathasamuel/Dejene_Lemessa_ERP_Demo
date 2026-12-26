import { describe, expect, it } from 'vitest'
import { act, RuleError, unused, type Act } from './engine'
import { bal, checks, shipPay } from './books'
import { doorShut } from './control'
import { available, netPrice, priceFor, sku, todos, unitPaid } from './rules'
import { scope } from './scope'
import { seed } from './seed'
import type { RoleId, State } from './types'

/* Every action also runs on the reduced copy that the server sends to that person. */
const at = new Date(2026, 11, 28, 14, 0).getTime(), S = () => seed(at), go = (s: State, w: RoleId, a: Act, t = at + 1000) => { const n = act(s, w, a, t); act(scope(s, w), w, a, t); return n }
const no = (s: State, w: RoleId, a: Act, m: RegExp) => { expect(() => go(s, w, a)).toThrow(RuleError); expect(() => go(s, w, a)).toThrow(m) }
const agree = (s: State) => { for (const c of checks(s)) expect(Math.abs(c.books - c.work), c.name).toBeLessThanOrEqual(1); for (const e of s.journal) expect(e.lines.reduce((a, l) => a + l[1], 0)).toBe(0); for (const k of s.skus) expect(s.card.filter(c => c.sku === k.id).reduce((a, c) => a + c.qty, 0), k.id).toBe(k.stock.wh) }
const yes = (s: State) => { const q = s.reqs[0]; for (const x of q.steps) { if (x.kind === 'sign') return s; s = go(s, x.role, { t: 'decide', id: q.id, how: 'approve' }) } return s }

describe('money of a home buyer', () => {
  const home = (s: State) => s.units.find(u => u.id === '18E')!, five = (s: State) => Math.round(netPrice(home(s)) * 0.05), pay = (s: State, ref = 'FT99999') => ({ t: 'unitPay', id: '18E', amount: five(s), method: 'Bank transfer', ref })
  const held = () => go(S(), 'agent', { t: 'hold', id: '18E', buyer: 'Sample Buyer Name', source: 'Phone' })
  it('counts only after the finance head saw it', () => {
    let s = held(); const cash = bal(s, 'construction', '1010'); s = go(s, 'agent', pay(s)); expect(bal(s, 'construction', '1010')).toBe(cash); expect(home(s).pays).toHaveLength(0); no(s, 'agent', pay(s), /already with the finance head/); no(s, 'agent', { t: 'release', id: '18E' }, /looked for/); no(s, 'agent', { t: 'unitSeen', id: s.receipts[0].id, yes: true }, /Finance Head/)
  })
  it('keeps the hold while the payment is looked for, and books it when found', () => {
    let s = held(); s = go(s, 'agent', pay(s)); const late = at + 60 * 3600e3; s = go(s, 'fin_construction', { t: 'unitSeen', id: s.receipts[0].id, yes: true }, late); expect(home(s).status).toBe('reserved'); expect(unitPaid(home(s))).toBe(five(s)); expect(s.receipts[0].status).toBe('seen'); no(s, 'fin_construction', { t: 'unitSeen', id: s.receipts[0].id, yes: true }, /already handled/); agree(s)
  })
  it('goes back to the agent with a reason when it is not found', () => { let s = held(); s = go(s, 'agent', pay(s)); no(s, 'fin_construction', { t: 'unitSeen', id: s.receipts[0].id }, /Write why/); s = go(s, 'fin_construction', { t: 'unitSeen', id: s.receipts[0].id, why: 'Not on the bank list' }); expect(home(s).status).toBe('held'); expect(todos(s, 'agent').some(x => x.text.includes('18E'))).toBe(true); agree(s) })
  it('is settled when the bank line is matched first', () => { let s = S(); const r = s.receipts[0]; s = go(s, 'fin_construction', { t: 'unitPay', id: r.unit, amount: r.amount, method: r.method, ref: r.ref }); expect(s.receipts[0].status).toBe('seen'); agree(s) })
  it('is paid back when a home is cancelled', () => {
    let s = S(); const u = s.units.find(x => x.status === 'reserved')!, had = unitPaid(u), keep = 100_000; no(s, 'agent', { t: 'unitBack', id: u.id, keep: had + 1, why: 'Moves abroad' }, /at most/); s = go(s, 'agent', { t: 'unitBack', id: u.id, keep, why: 'The family moves abroad' }); no(s, 'agent', { t: 'unitPay', id: u.id, amount: 1000, method: 'Bank transfer', ref: 'FT77777' }, /being cancelled/)
    expect(s.reqs[0].steps.map(x => x.role).slice(0, 2)).toEqual(['fin_construction', 'md_construction']); s = yes(s); const v = s.units.find(x => x.id === u.id)!; expect(s.reqs[0].status).toBe('approved'); expect(v).toMatchObject({ status: 'available', pays: [] }); expect(bal(s, 'construction', '4200')).toBe(-keep); agree(s)
  })
})
describe('money of a shipment', () => {
  it('leaves only through the finance head', () => {
    let s = go(S(), 'importer', { t: 'shipDoc', id: 'SH 2608', i: 7 }); const cash = bal(s, 'trading', '1010'), h = () => s.ships.find(x => x.id === 'SH 2608')!, total = shipPay(s, h(), true).total; s = go(s, 'importer', { t: 'shipMove', id: 'SH 2608' }); expect(h().stage).toBe(5); expect(bal(s, 'trading', '1010')).toBe(cash); no(s, 'importer', { t: 'shipPaid', id: 'SH 2608' }, /Finance Head/); no(s, 'importer', { t: 'shipMove', id: 'SH 2608' }, /pay first/); no(s, 'fin_trading', { t: 'shipPaid', id: 'SH 2608', total: 5 }, /amount has changed/)
    const back = go(s, 'fin_trading', { t: 'shipNo', id: 'SH 2608', why: 'The customs paper is not clear' }); expect(back.ships.find(x => x.id === 'SH 2608')!.ask).toBeUndefined(); expect(back.tasks[0].to).toBe('importer')
    s = go(s, 'fin_trading', { t: 'shipPaid', id: 'SH 2608', total }); expect(h().stage).toBe(6); expect(bal(s, 'trading', '1010')).toBe(cash - total); no(s, 'fin_trading', { t: 'shipPaid', id: 'SH 2608' }, /No payment/); agree(s)
  })
})
describe('showrooms 2 to 5', () => {
  const sale = { t: 'saleNew', lines: [{ sku: 'MIX01', qty: 2 }, { sku: 'ELB25', qty: 40 }], disc: 0, method: 'Cash' }
  it('sell from their own shelves, close their own drawer and bank it', () => {
    let s = S(); const one = sku(s, 'MIX01').stock.sr1; s = go(s, 'seller2', sale); expect(sku(s, 'MIX01').stock).toMatchObject({ sr1: one, sr2: 16 }); expect(s.sales[0]).toMatchObject({ loc: 'sr2', status: 'done', net: 2 * 6900 + 40 * 48 }); const c = s.sales.filter(x => x.loc === 'sr2' && x.method === 'Cash').reduce((a, x) => a + x.total, 0)
    no(s, 'showroom2', { t: 'bankIn', ref: 'DP70001' }, /close the drawer/); s = go(s, 'seller2', { t: 'cashClose', counted: c }); expect(s.closes[0].loc).toBe('sr2'); s = go(s, 'showroom2', { t: 'bankIn', ref: 'DP70001' }); expect(s.drops[0]).toMatchObject({ loc: 'sr2', amount: c }); no(s, 'showroom', { t: 'bankIn', ref: 'DP70002' }, /Cashier/); s = go(s, 'fin_trading', { t: 'bankSeen', id: s.drops[0].id }); agree(s)
  })
  it('cannot touch the papers of another showroom', () => { const s = S(); no(s, 'seller3', { ...sale, t: 'orderNew', id: 'PF 64', place: 'Bole', want: at + 864e5, pay: 'Bank transfer', ref: 'FT1234' }, /belongs to Showroom 1/); no(s, 'seller3', { t: 'moveGet', id: 'TR 310', broken: [0, 0] }, /Only that showroom/); no(s, 'showroom4', { t: 'moveNew', to: 'sr1', sku: 'MIX01', qty: 1 }, /own showroom/) })
  it('ask their own supervisor for a discount', () => { let s = go(S(), 'seller3', { ...sale, disc: 8 }); expect(s.sales[0].status).toBe('waiting'); expect(available(s, 'sr3', 'ELB25')).toBe(sku(s, 'ELB25').stock.sr3 - 40); expect(s.reqs[0].steps[0].role).toBe('showroom3'); no(s, 'showroom', { t: 'decide', id: s.reqs[0].id, how: 'approve' }, /Showroom 3/); s = yes(s); expect(s.sales[0].status).toBe('done'); agree(s); let q = go(S(), 'seller5', { t: 'quoteNew', customer: 'Sample Shop', phone: '0911001122', lines: [{ sku: 'MIX01', qty: 10 }], disc: 8 }); no(q, 'showroom', { t: 'quoteOk', id: q.quotes[0].id, yes: true }, /Showroom 5/); q = go(q, 'showroom5', { t: 'quoteOk', id: q.quotes[0].id, yes: true }); expect(q.quotes[0].status).toBe('sent') })
  it('take back a sale with several items', () => { let s = go(S(), 'seller2', { ...sale, method: 'Telebirr' }); const v = s.invoices.find(x => x.ref === s.sales[0].id)!; s = go(s, 'fin_trading', { t: 'saleBack', id: v.id, why: 'Wrong colour for both' }); expect(sku(s, 'ELB25').stock.sr2).toBe(520); agree(s) })
})
describe('a request that was sent back', () => {
  const back = (s: State, w: RoleId) => go(s, w, { t: 'decide', id: s.reqs[0].id, how: 'return', note: 'Please check the numbers' })
  it('is changed for real and counted again', () => {
    let s = go(S(), 'engineer', { t: 'siteAsk', boq: '07', place: 'Floor 13', lines: [{ sku: 'PPR25', qty: 900 }] }); s = back(s, 'pm'); const was = s.reqs[0].amount; no(s, 'engineer', { t: 'resubmit', id: s.reqs[0].id, why: 'Fewer pipes', fix: { lines: [{ sku: 'PPR25', qty: 900_000 }] } }, /left in the budget/); s = go(s, 'engineer', { t: 'resubmit', id: s.reqs[0].id, why: 'Fewer pipes', fix: { lines: [{ sku: 'PPR25', qty: 300 }] } }); expect(s.reqs[0].amount).toBe(was / 3); expect(s.reqs[0].data.lines[0].qty).toBe(300); expect(s.reqs[0].lines[0][1]).toBe('300 bar')
  })
  it('lets a sale go through when the new discount is inside the own range', () => { let s = go(S(), 'seller', { t: 'saleNew', lines: [{ sku: 'MIX01', qty: 2 }], disc: 9, method: 'Telebirr' }); s = back(s, 'showroom'); s = go(s, 'seller', { t: 'resubmit', id: s.reqs[0].id, why: 'Agreed on less', fix: { disc: 5 } }); expect(s.reqs[0].status).toBe('approved'); expect(s.sales[0]).toMatchObject({ status: 'done', disc: 5, net: 13_110 }); agree(s) })
  it('can be taken back before anybody agreed', () => { let s = go(S(), 'seller', { t: 'saleNew', lines: [{ sku: 'MIX01', qty: 2 }], disc: 9, method: 'Telebirr' }); no(s, 'showroom', { t: 'withdraw', id: s.reqs[0].id }, /Only the person/); s = go(s, 'seller', { t: 'withdraw', id: s.reqs[0].id }); expect(s.sales[0].status).toBe('cancelled'); no(s, 'agent', { t: 'withdraw', id: 'RQ 531' }, /not found|Only the person/) })
  it('payroll can be corrected and paid', () => {
    let s = go(S(), 'hr', { t: 'payNew' }); const e = s.staff[0], first = s.reqs[0].amount; no(s, 'hr', { t: 'staffSet', id: e.id, absent: 2, overtime: 0 }, /already prepared/); s = back(s, 'finance'); expect(s.payruns[0].status).toBe('returned'); s = go(s, 'hr', { t: 'staffSet', id: e.id, absent: 5, overtime: 0 }); s = go(s, 'hr', { t: 'resubmit', id: s.reqs[0].id, why: 'Absence corrected' }); expect(s.reqs[0].amount).toBeLessThan(first); expect(s.payruns[0]).toMatchObject({ status: 'waiting' }); expect(s.payruns[0].rows[0].absent).toBeGreaterThan(0); s = yes(s)
    if (s.payruns[0].status === 'approved') { s = go(s, 'finance', { t: 'payOut', id: s.payruns[0].id }); agree(s) }
  })
})
describe('money that goes back', () => {
  it('a paid order that stops waits for the finance head', () => { let s = go(S(), 'fin_trading', { t: 'orderPaid', id: 'SO 75' }); s = go(s, 'seller', { t: 'orderStop', id: 'SO 75', why: 'The clinic was closed' }); agree(s); const o = s.orders.find(x => x.id === 'SO 75')!; expect(o.back!.amount).toBe(o.total); expect(todos(s, 'fin_trading').some(x => x.id === 'refund')).toBe(true); s = go(s, 'fin_trading', { t: 'orderBack', id: 'SO 75', ref: 'FT88001' }); no(s, 'fin_trading', { t: 'orderBack', id: 'SO 75', ref: 'FT88002' }, /Nothing/); agree(s) })
  it('delivered goods come back to the shelf and a credit note follows', () => {
    let s = S(); const before = sku(s, 'WC01').stock.wh; no(s, 'store', { t: 'backIn', id: 'DN 50', rows: [0, 15], why: 'Wrong model' }, /At most 14/); no(s, 'store', { t: 'backIn', id: 'DN 52', rows: [1, 1], why: 'Wrong model' }, /delivered/); s = go(s, 'store', { t: 'backIn', id: 'DN 50', rows: [0, 4], why: 'Wrong model' }); expect(sku(s, 'WC01').stock.wh).toBe(before + 4); expect(s.backs[0]).toMatchObject({ status: 'in', total: Math.round(4 * 24500 * 1.15) }); agree(s)
    no(s, 'store', { t: 'backIn', id: 'DN 50', rows: [0, 11], why: 'Wrong model' }, /At most 10/); s = go(s, 'fin_trading', { t: 'backPay', id: s.backs[0].id }); expect(s.invoices[0]).toMatchObject({ kind: 'credit' }); no(s, 'fin_trading', { t: 'backPay', id: s.backs[0].id }, /already credited/); agree(s)
    s = go(s, 'store', { t: 'backIn', id: 'DN 49', rows: [2, 0], why: 'Too many ordered' }); const c = s.customers.find(x => x.name === 'Sample Builder Two')!.balance; s = go(s, 'fin_trading', { t: 'backPay', id: s.backs[0].id }); expect(s.customers.find(x => x.name === 'Sample Builder Two')!.balance).toBe(c - s.backs[0].total); agree(s)
  })
  it('a member gets at most the unused days', () => { let s = S(); const m = s.members.find(x => !x.frozen && x.end > at + 20 * 864e5 && !s.reqs.some(q => q.data.member === x.id))!, top = unused(s, m); no(s, 'reception', { t: 'memberBack', id: m.id, amount: top + 50, why: 'Moves to Adama' }, /are worth/); s = go(s, 'reception', { t: 'memberBack', id: m.id, amount: top - 10, why: 'Moves to Adama' }); s = yes(s); expect(s.members.find(x => x.id === m.id)!.end).toBeLessThan(at + 2000); agree(s) })
  it('a change of work is raised by the project manager', () => { let s = S(); no(s, 'qs', { t: 'changeAsk', boq: '07', amount: 400_000, what: 'More pipes', why: 'New bathroom plan' }, /Project Manager/); s = go(s, 'pm', { t: 'changeAsk', boq: '07', amount: 400_000, what: 'More pipes', why: 'New bathroom plan' }); s = yes(s); expect(s.boq.find(b => b.code === '07')!.variation).toBe(400_000) })
})
describe('items, prices and customers', () => {
  const item = { id: 'VAL20', name: 'Ball valve 20 mm', cat: 'Fittings', unit: 'piece', min: 50, usd: 1.2 }
  it('a new item is sold only after it has a price', () => {
    let s = go(S(), 'stock', { t: 'skuNew', ...item }); no(s, 'stock', { t: 'skuNew', ...item }, /already used/); no(s, 'seller', { t: 'quoteNew', customer: 'Sample Shop', phone: '0911001122', lines: [{ sku: 'VAL20', qty: 1 }], disc: 0 }, /no price/); no(s, 'seller', { t: 'priceSet', sku: 'VAL20', price: 400 }, /Managing Director/); expect(todos(s, 'md_trading').some(x => x.id === 'price')).toBe(true)
    s = go(s, 'md_trading', { t: 'priceSet', sku: 'VAL20', price: 400 }); s = go(s, 'seller', { t: 'quoteNew', customer: 'Sample Shop', phone: '0911001122', lines: [{ sku: 'VAL20', qty: 1 }], disc: 0 }); expect(s.quotes[0].net).toBe(400); no(s, 'md_trading', { t: 'priceSet', sku: 'WC01', price: 100 }, /cannot be lower/); agree(s)
  })
  it('a file is read whole or not at all', () => { const s = S(); no(s, 'stock', { t: 'skuLoad', rows: [item, { ...item, id: 'VAL25' }] }, /already on the list/); expect(go(s, 'stock', { t: 'skuLoad', rows: [item, { ...item, id: 'VAL25', name: 'Ball valve 25 mm' }] }).skus).toHaveLength(s.skus.length + 2); no(s, 'md_trading', { t: 'priceLoad', rows: [{ sku: 'XX', price: 5 }] }, /not on the list/); no(s, 'stock', { t: 'skuLoad', rows: [null] }, /Write/) })
  it('a price group lowers the price of its customers', () => { let s = S(); expect(priceFor(s, 'Sample Hotel Project', 'MIX01')).toBe(6486); expect(priceFor(s, 'Somebody', 'MIX01')).toBe(6900); no(s, 'md_trading', { t: 'groupSet', group: 'Retail', less: 5 }, /price group/); s = go(s, 'md_trading', { t: 'groupSet', group: 'Project', less: 10 }); s = go(s, 'seller', { t: 'quoteNew', customer: 'Sample Hotel Project', phone: '0911001122', lines: [{ sku: 'MIX01', qty: 1 }], disc: 0 }); expect(s.quotes[0].net).toBe(6210) })
  it('a new customer starts without credit', () => { let s = go(S(), 'seller4', { t: 'custNew', name: 'Sample New Shop', phone: '0911 55 44 33' }); const c = s.customers.at(-1)!; expect(c).toMatchObject({ limit: 0, group: 'Retail', phone: '0911554433' }); no(s, 'seller4', { t: 'custSet', id: c.id, limit: 5 }, /Finance Head/); no(s, 'seller', { t: 'saleNew', lines: [{ sku: 'MIX01', qty: 1 }], disc: 0, method: 'Credit', customer: 'Sample New Shop' }, /credit limit/); s = go(s, 'fin_trading', { t: 'custSet', id: c.id, limit: 50_000 }); s = go(s, 'seller', { t: 'saleNew', lines: [{ sku: 'MIX01', qty: 1 }], disc: 0, method: 'Credit', customer: 'Sample New Shop' }); expect(s.customers.at(-1)!.balance).toBe(7935); agree(s) })
  it('a closed page refuses its new work too', () => { const s = S(); s.control.cut.reception = ['/members']; expect(doorShut(s, 'reception', 'memberBack')).toBe(true) })
})
