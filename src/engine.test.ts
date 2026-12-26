import { describe, expect, it } from 'vitest'
import { seed } from './seed'
import { act } from './engine'
import { FIN, alerts, available, boqState, budget, buildRoute, canDecide, cashOf, clash, current, fingerprint, forecast, icBalance, icOpen, inbox, landed, mState, monthMoney, project, renewal, ROLES, series, sku, spanOf, unitOverdue, unitPaid, netPrice, LIMITS, deferred } from './rules'
import { bal, checks, eliminations, incomeTax, paySum } from './books'
import { scope } from './scope'
import type { RoleId, State } from './types'

const T = new Date(2026, 11, 25, 11, 0).getTime()
const CERT = { serial: 'T-ceo', value: 'x' }
const S = () => { const s = seed(T); for (const r of ROLES) s.keys.push({ serial: 'T-' + r.id, role: r.id, jwk: { kty: 'EC', crv: 'P-256', x: '', y: '' }, from: 0, to: 9e15, status: 'valid' }); return s }
const agree = (s: State) => { for (const c of checks(s)) expect(Math.abs(c.books - c.work), c.name).toBeLessThanOrEqual(1); for (const e of s.journal) expect(e.lines.reduce((a, l) => a + l[1], 0)).toBe(0) }
let clock = 1000
/* Works on the full copy, so it must also work on the part this person receives. */
const go = (s: State, who: RoleId, a: any) => { const n = act(s, who, a, T + ++clock); act(scope(s, who), who, a, T + clock); if (!icOpen(n).length) agree(n); return n }
const no = (s: State, who: RoleId, a: any, m: RegExp) => expect(() => go(s, who, a)).toThrow(m)
const PIPES = { t: 'siteAsk', boq: '07', place: 'Floors 12 to 14', lines: [{ sku: 'PPR25', qty: 1300 }, { sku: 'UPVC110', qty: 400 }, { sku: 'ELB25', qty: 2600 }] }

describe('seed obeys the rules', () => {
  const s = S()
  it('unit counts match the public listing', () => { const c = (x: string) => s.units.filter(u => u.status === x).length; expect([s.units.length, c('available'), c('reserved'), c('contracted')]).toEqual([187, 102, 50, 35]) })
  it('bank references are unique and nobody overpaid', () => { const r = s.units.flatMap(u => u.pays.map(p => p.ref)); expect(new Set(r).size).toBe(r.length); s.units.forEach(u => expect(unitPaid(u)).toBeLessThanOrEqual(netPrice(u))) })
  it('no spa clash, classes within capacity', () => { for (const b of s.bookings) expect(clash({ ...s, bookings: s.bookings.filter(x => x !== b) }, b)).toBe(''); s.classes.forEach(c => expect(c.booked).toBeLessThanOrEqual(c.cap)) })
  it('raiser is never in the route, every login has work pages', () => { for (const q of s.reqs) expect(q.steps.some(x => x.role === q.by)).toBe(false); for (const r of ROLES) expect(r.pages).toContain(r.home) })
  it('nothing is in the future and stock is never negative', () => { s.sales.forEach(x => expect(x.at).toBeLessThanOrEqual(T)); s.skus.forEach(k => Object.values(k.stock).forEach(v => expect(v).toBeGreaterThanOrEqual(0))) })
  it('every approved import order has a shipment', () => { expect(s.reqs.filter(q => q.type === 'purchase_order' && q.status === 'approved')).toHaveLength(0) })
  it('sells above cost and landed cost is below price', () => { for (const h of s.ships) for (const r of landed(s, h).rows) { expect(r.unit).toBeLessThan(r.k.price); expect(r.unit).toBeGreaterThan(r.k.price * 0.45) } })
  it('steel is the budget problem, whole project close to plan', () => { expect(s.boq.filter(b => boqState(b) === 'over').map(b => b.code)).toEqual(['03']); const p = project(s); expect(Math.abs(p.variance / p.bac)).toBeLessThan(0.04) })
  it('works on the first day of a month and at night', () => { for (const d of [new Date(2027, 0, 1, 0, 5), new Date(2027, 1, 28, 23, 50)]) { const x = seed(d.getTime()); expect(monthMoney(x, 'trading')).toBeGreaterThan(0); expect(series(x, 'construction')).toHaveLength(6); x.sales.forEach(v => expect(v.at).toBeLessThanOrEqual(d.getTime())) } })
  it('prints headline numbers', () => { const p = project(s); console.log({ bac: p.bac, progress: p.progress, eac: p.eac, series: { t: series(s, 'trading'), c: series(s, 'construction'), f: series(s, 'fitness') }, cash: [cashOf(s, 'trading'), cashOf(s, 'construction'), cashOf(s, 'fitness')], late: s.units.filter(u => unitOverdue(s, u)).length, ren: renewal(s), states: ['active', 'expiring', 'expired', 'frozen'].map(x => s.members.filter(m => mState(s, m) === x).length), deferred: deferred(s), alerts: alerts(s).map(a => a.text), ships: s.ships.map(h => [h.id, Math.round(landed(s, h).total), h.estimate, ...landed(s, h).rows.map(r => `${r.k.id} ${Math.round(r.unit)}/${r.k.price}`)]) }) })
})

describe('the main story', () => {
  it('runs from shipment to group view', () => {
    let s = S()
    const sh = s.ships[0]
    s = go(s, 'engineer', PIPES)
    const q = () => s.reqs.find(r => r.title.includes('Floors 12 to 14'))!
    expect(q().steps.map(x => x.role)).toEqual(['pm', 'md_construction', 'ceo'])
    no(s, 'ceo', { t: 'decide', id: q().id, how: 'approve', sig: 'x', cert: CERT }, /waiting for the Project Manager/)
    s = go(s, 'pm', { t: 'decide', id: q().id, how: 'approve' }); s = go(s, 'md_construction', { t: 'decide', id: q().id, how: 'approve' })
    no(s, 'ceo', { t: 'decide', id: q().id, how: 'approve' }, /sign/)
    s = go(s, 'ceo', { t: 'decide', id: q().id, how: 'approve', sig: 'x', cert: CERT })
    expect(q().status).toBe('approved'); expect(q().steps[2].print).toBe(fingerprint(q()))
    const m = () => s.moves.find(x => x.reqId === q().id)!
    no(s, 'store', { t: 'moveSend', id: m().id }, /Not enough/)
    s = go(s, 'store', { t: 'shipCount', id: sh.id, good: [8985, 896, 20000, 6000], broken: [15, 4, 0, 0] })
    s = go(s, 'store', { t: 'moveSend', id: m().id })
    const before = s.boq.find(b => b.code === '07')!
    s = go(s, 'engineer', { t: 'moveGet', id: m().id, broken: [0, 2, 0] })
    const after = s.boq.find(b => b.code === '07')!
    expect(boqState(after)).toBe('ok'); expect(after.actual).toBeGreaterThan(before.actual); expect(after.committed).toBe(0)
    expect(icOpen(s)).toHaveLength(1)
    s = go(s, 'finance', { t: 'icCredit', id: icOpen(s)[0].id }); expect(icOpen(s)).toHaveLength(0); expect(icBalance(s)).toBeGreaterThan(0)
    no(s, 'engineer', { t: 'moveGet', id: m().id, broken: [0, 0, 0] }, /not on the way/)
  })
})

describe('rules that protect the money', () => {
  it('nobody approves twice or approves their own', () => {
    let s = S(); s = go(s, 'engineer', PIPES); const id = s.reqs[0].id
    no(s, 'engineer', { t: 'decide', id, how: 'approve' }, /You raised/)
    s = go(s, 'md_construction', { t: 'standin', to: 'pm' }); s = go(s, 'pm', { t: 'decide', id, how: 'approve' })
    expect(canDecide(s, s.reqs[0], 'pm')).toBe(false)
  })
  it('send back needs a reason and creates a new version', () => {
    let s = go(S(), 'engineer', PIPES); const id = s.reqs[0].id; no(s, 'pm', { t: 'decide', id, how: 'return', note: '' }, /reason/)
    s = go(s, 'pm', { t: 'decide', id, how: 'return', note: 'Split by floor' }); s = go(s, 'engineer', { t: 'resubmit', id, why: 'Split now' }); expect(s.reqs[0].version).toBe(2); expect(current(s.reqs[0])!.role).toBe('pm')
  })
  it('apartments: no double promise, no cash, no reused reference', () => {
    let s = go(S(), 'agent', { t: 'hold', id: '18E', buyer: 'Sample Buyer', source: 'Golden Expo', disc: 0 })
    no(s, 'agent', { t: 'hold', id: '18E', buyer: 'Second Buyer', source: 'Phone', disc: 0 }, /promised twice/)
    const u = s.units.find(x => x.id === '18E')!, five = Math.round(u.price * 0.05)
    no(s, 'agent', { t: 'unitPay', id: '18E', amount: five, method: 'Cash', ref: 'FT99999' }, /Cash is not allowed/)
    no(s, 'agent', { t: 'unitPay', id: '18E', amount: five, method: 'Bank transfer', ref: 'ft48100' }, /already used/)
    no(s, 'agent', { t: 'unitPay', id: '18E', amount: five - 5, method: 'Bank transfer', ref: 'FT99999' }, /at least/)
    s = go(s, 'agent', { t: 'unitPay', id: '18E', amount: five, method: 'Bank transfer', ref: 'FT99999' }); expect(s.units.find(x => x.id === '18E')!.status).toBe('held'); s = go(s, 'fin_construction', { t: 'unitSeen', id: s.receipts[0].id, yes: true }); expect(s.units.find(x => x.id === '18E')!.status).toBe('reserved')
    s = go(s, 'agent', { t: 'contract', id: '18E' }); for (const w of ['fin_construction', 'md_construction'] as RoleId[]) s = go(s, w, { t: 'decide', id: s.reqs[0].id, how: 'approve' }); expect(s.units.find(x => x.id === '18E')!.status).toBe('contracted')
  })
  it('two site requests cannot share the same budget money', () => { const big = { t: 'siteAsk', boq: '07', place: 'Floor 20', lines: [{ sku: 'UPVC110', qty: 9000 }] }; const s = go(S(), 'engineer', big); no(s, 'engineer', big, /left in the budget/) })
  it('cheques and rejected requests are final', () => { let s = go(S(), 'fin_trading', { t: 'cheque', id: 'CQ 114', to: 'cleared' }); no(s, 'fin_trading', { t: 'cheque', id: 'CQ 114', to: 'deposited' }, /Already/); no(s, 'fin_trading', { t: 'cheque', id: 'CQ 114', to: 'cleared' }, /Deposit it first/) })
  it('a hold ends after 48 hours', () => { const s = go(S(), 'agent', { t: 'hold', id: '18E', buyer: 'Sample Buyer', source: 'Phone', disc: 0 }); const l = act(s, 'agent', { t: 'hold', id: '21J', buyer: 'Another Buyer', source: 'Phone', disc: 0 }, T + 49 * 3600e3); expect(l.units.find(u => u.id === '18E')!.status).toBe('available') })
  it('sales: stock, credit and discount limits', () => {
    let s = S(); const base = { t: 'saleNew', sku: 'WC01', qty: 2, disc: 0, method: 'Cash', customer: '' }
    no(s, 'seller', { ...base, qty: 500 }, /transfer/); no(s, 'seller', { ...base, method: 'Credit', customer: 'Sample Hardware Shop, Adama' }, /days late/)
    s = go(s, 'seller', { ...base, disc: 10 }); expect(available(s, 'sr1', 'WC01')).toBe(7); expect(sku(s, 'WC01').stock.sr1).toBe(9)
    s = go(s, 'showroom', { t: 'decide', id: s.reqs[0].id, how: 'approve' }); expect(sku(s, 'WC01').stock.sr1).toBe(7)
    no(s, 'seller', { t: 'cashClose', counted: 1 }, /Explain/)
  })
  it('gym: ended plan is stopped, renewal opens the door once', () => {
    let s = go(S(), 'reception', { t: 'checkin', id: 'M1000' }); expect(s.checkins[0].ok).toBe(false)
    const cash = cashOf(s, 'fitness'); s = go(s, 'reception', { t: 'renew', id: 'M1000', plan: 'Quarterly', method: 'Telebirr' }); expect(cashOf(s, 'fitness') - cash).toBe(12000)
    s = go(s, 'reception', { t: 'checkin', id: 'M1000' }); expect(s.checkins[0].ok).toBe(true); no(s, 'reception', { t: 'checkin', id: 'M1000' }, /already/)
  })
  it('spa blocks the same therapist and the same room', () => { const s = S(), b = s.bookings[6]; no(s, 'reception', { t: 'book', service: 'Deep tissue massage', therapist: 'Yordanos', room: 'Massage room 2', start: b.start + 1800e3, client: 'Test' }, /busy/); no(s, 'reception', { t: 'book', service: 'Deep tissue massage', therapist: 'Kalkidan', room: 'Massage room 1', start: b.start + 1800e3, client: 'Test' }, /taken/); expect(spanOf(b.service)).toBe(75 * 60e3) })
  it('every request type can be finished', () => { for (const t of Object.keys(LIMITS) as any[]) for (const a of [1000, 5e7]) for (const w of ROLES) expect(buildRoute(t, a, w.id).length).toBeGreaterThan(0) })
  it('all waiting seed requests can be approved to the end', () => { let s = S(); for (let i = 0; i < 40; i++) { const q = s.reqs.find(r => r.status === 'waiting'); if (!q) break; const w = current(q)!.role; expect(inbox(s, w)).toContain(q); s = go(s, w, { t: 'decide', id: q.id, how: 'approve', sig: 'x', cert: CERT }) } expect(s.reqs.every(r => r.status !== 'waiting')).toBe(true); s.boq.forEach(b => expect(forecast(b)).toBeLessThan(budget(b) * 1.2)) })
})

describe('books, pay, invoices and bank', () => {
  it('opening books agree with the daily records', () => agree(S()))
  it('income tax follows the 2025 bands', () => { expect([2000, 4000, 7000, 10000, 14000, 20000].map(incomeTax)).toEqual([0, 300, 900, 1650, 2850, 4950]) })
  it('payroll: prepare, approve, pay, pay the tax', () => {
    let s = go(S(), 'hr', { t: 'payNew' }); const r = s.payruns[0]; no(s, 'hr', { t: 'payNew' }, /already/); no(s, 'finance', { t: 'payOut', id: r.id }, /not approved/)
    for (const w of s.reqs[0].steps.map(x => x.role)) s = go(s, w, { t: 'decide', id: s.reqs[0].id, how: 'approve', sig: 'x', cert: { serial: 'T-' + w, value: 'x' } })
    s = go(s, 'finance', { t: 'payOut', id: r.id }); const t = paySum(r.rows); expect(t.gross).toBe(t.net + t.tax + t.pension)
    for (const d of ['trading', 'construction', 'fitness']) { s = go(s, FIN[d], { t: 'taxPay', div: d, kind: 'payroll' }); expect(bal(s, d as any, '2110')).toBe(0) }
    no(s, 'finance', { t: 'payOut', id: r.id }, /not approved/)
  })
  it('a returned sale puts everything back', () => {
    const a = S(), v = a.invoices.find(x => x.ref === 'S 8801')!; let s = go(a, 'fin_trading', { t: 'saleBack', id: v.id, why: 'Wrong size' })
    expect(sku(s, 'MIX01').stock.sr1).toBe(sku(a, 'MIX01').stock.sr1 + 2); expect(s.invoices[0].against).toBe(v.id); no(s, 'fin_trading', { t: 'saleBack', id: v.id, why: 'Again' }, /already returned/)
  })
  it('invoices wait when the line is down', () => {
    let s = go(S(), 'finance', { t: 'lineSet', on: false }); s = go(s, 'seller', { t: 'saleNew', sku: 'WC01', qty: 1, disc: 0, method: 'Cash', customer: '' }); expect(s.invoices[0].status).toBe('waiting'); no(s, 'finance', { t: 'invSend' }, /off/)
    s = go(s, 'finance', { t: 'lineSet', on: true }); s = go(s, 'finance', { t: 'invSend' }); expect(s.invoices[0].reg).toMatch(/^TEST/)
  })
  it('bank lines: fee, buyer deposit, and no line twice', () => {
    let s = S(); const u = s.units.find(x => unitOverdue(s, x) > 0)!; s = go(s, 'finance', { t: 'bankFee', id: 'BL 81' }); s = go(s, 'finance', { t: 'bankUnit', id: 'BL 80', unit: u.id }); expect(unitOverdue(s, s.units.find(x => x.id === u.id)!)).toBe(0)
    no(s, 'finance', { t: 'bankFee', id: 'BL 81' }, /settled/); s = go(s, 'finance', { t: 'bankGet' }); const n = s.feed.length; expect(new Set(s.feed.map(f => f.ref)).size).toBe(n); s = go(s, 'finance', { t: 'bankGet' }); expect(s.feed.length).toBe(n)
  })
  it('every kind of money action keeps the books right', () => {
    let s = S(); s.cash.trading += 60e6; s.journal.push({ id: 'JE x', at: T, div: 'trading', ref: 'x', text: 'x', lines: [['1010', 60e6], ['3000', -60e6]] })
    for (const m of ['Cash', 'Telebirr', 'Cheque', 'Credit']) s = go(s, 'seller', { t: 'saleNew', sku: 'ELB25', qty: 10, disc: 0, method: m, customer: 'Sample Hotel Project' })
    s = go(s, 'fin_trading', { t: 'cheque', id: s.cheques[0].id, to: 'deposited' }); s = go(s, 'fin_trading', { t: 'cheque', id: s.cheques[0].id, to: 'cleared' })
    s = go(s, 'reception', { t: 'join', name: 'New Person', phone: '0911999888', plan: 'Annual', method: 'Cash' }); s = go(s, 'reception', { t: 'renew', id: s.members[0].id, plan: 'Monthly', method: 'Telebirr' })
    for (const w of s.reqs.find(q => q.id === 'RQ 535')!.steps.filter(x => x.status === 'waiting').map(x => x.role)) s = go(s, w, { t: 'decide', id: 'RQ 535', how: 'approve' }); s = go(s, 'fin_construction', { t: 'certPay', id: 'IPC 26' }); s = go(s, 'finance', { t: 'icPay' }); expect(icBalance(s)).toBe(0)
    s = go(s, 'seller', { t: 'moveGet', id: 'TR 310', broken: [1, 0] })
    s = go(s, 'importer', { t: 'shipDoc', id: 'SH 2608', i: 7 }); s = go(s, 'importer', { t: 'shipMove', id: 'SH 2608' }); s = go(s, 'fin_trading', { t: 'shipPaid', id: 'SH 2608' }); s = go(s, 'importer', { t: 'shipMove', id: 'SH 2608' }); s = go(s, 'store', { t: 'shipCount', id: 'SH 2608', good: [94, 110, 13], broken: [2, 0, 1] })
    s = go(s, 'fin_fitness', { t: 'journal', div: 'fitness', text: 'December rent', amount: 180000, debit: '5200', credit: '1010' }); s = go(s, 'cfo', { t: 'decide', id: s.reqs[0].id, how: 'approve' }); no(s, 'fin_trading', { t: 'journal', div: 'trading', text: 'Change stock', amount: 5, debit: '1200', credit: '5200' }, /daily work/)
    s = go(s, 'fin_trading', { t: 'taxPay', div: 'trading', kind: 'vat' }); agree(s)
  })
  it('group eliminations balance', () => { const e = eliminations(S()); expect(Object.values(e).reduce((a, b) => a + b, 0)).toBe(0) })
  it('signing needs your own valid certificate', () => { const s = S(), c = s.reqs.find(r => current(r)?.kind === 'sign')!; no(s, 'ceo', { t: 'decide', id: c.id, how: 'approve', sig: 'x', cert: { serial: 'T-cfo', value: 'x' } }, /certificate/) })
})
