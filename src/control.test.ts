import { describe, expect, it } from 'vitest'
import { act, RuleError, type Act } from './engine'
import { askWhom, GOALS, may, pagesOf, staffOf } from './control'
import { alerts, budget, buildRoute, ROLES, todos } from './rules'
import { docs } from './trail'
import { scope } from './scope'
import { seed } from './seed'
import type { RoleId, State } from './types'

const at = new Date(2026, 11, 28, 14, 0).getTime(), S = () => seed(at), go = (s: State, w: RoleId, a: Act) => act(s, w, a, at + 1000)
const no = (s: State, w: RoleId, a: Act, m: RegExp) => { expect(() => go(s, w, a)).toThrow(RuleError); expect(() => go(s, w, a)).toThrow(m) }
const q = (disc: number) => ({ t: 'quoteNew', customer: 'Sample Shop', phone: '0911001122', lines: [{ sku: 'MIX01', qty: 10 }], disc })
const sale = { t: 'saleNew', sku: 'ELB25', qty: 10, disc: 0, method: 'Cash', customer: '' }

describe('discount ranges', () => {
  it('the branch manager sets the range of the seller, up to the own range', () => {
    let s = S(); no(s, 'showroom', { t: 'discSet', role: 'seller', max: 11 }, /ends at 10%/); no(s, 'seller', { t: 'discSet', role: 'seller', max: 9 }, /above this person/); no(s, 'showroom', { t: 'discSet', role: 'showroom', max: 20 }, /above this person/); no(s, 'md_construction', { t: 'discSet', role: 'seller', max: 1 }, /above this person/)
    for (const max of [-1, 0.3, NaN, '5']) no(s, 'showroom', { t: 'discSet', role: 'seller', max }, /half percent/)
    s = go(s, 'showroom', { t: 'discSet', role: 'seller', max: 8 }); expect(go(s, 'seller', q(8)).quotes[0].status).toBe('sent'); expect(go(s, 'seller', q(8.5)).quotes[0]).toMatchObject({ status: 'boss', ask: 'showroom' }); expect(s.log[0].text).toMatch(/from 5% to 8%/)
  })
  it('a smaller range of a manager also limits the people below', () => { const s = go(S(), 'ceo', { t: 'discSet', role: 'showroom', max: 3 }); expect(may(s.control, 'seller')).toBe(3); expect(go(s, 'seller', q(5)).quotes[0].ask).toBe('md_trading') })
  it('counter sale and proforma climb the same way', () => {
    const s = S(); for (const d of [6, 12, 28]) { const up = askWhom(s.control, 'seller', d); expect(go(s, 'seller', q(d)).quotes[0].ask).toBe(up[up.length - 1]); expect(go(s, 'seller', { ...sale, disc: d }).reqs[0].steps.map(x => x.role)).toEqual(up) } no(s, 'seller', q(31), /between 0 and 30/); no(s, 'seller', { ...sale, disc: 31 }, /between 0 and 30/)
  })
  it('a waiting question stays with the person it was sent to', () => { let s = go(S(), 'seller', q(8)); const id = s.quotes[0].id; s = go(s, 'showroom', { t: 'discSet', role: 'seller', max: 10 }); expect(go(s, 'showroom', { t: 'quoteOk', id, yes: true }).quotes.find(x => x.id === id)!.status).toBe('sent') })
  it('homes: inside the range at once, above it through the managers', () => {
    const h = { t: 'hold', id: '18E', buyer: 'Sample Buyer', source: 'Phone' }; let s = go(S(), 'agent', { ...h, disc: 1 }); expect(s.units.find(u => u.id === '18E')!.disc).toBe(1); expect(s.reqs[0].type).not.toBe('unit_price')
    s = go(S(), 'agent', { ...h, disc: 5 }); expect(s.reqs[0].steps.map(x => x.role).slice(0, 2)).toEqual(['sales_head', 'md_construction']); expect(s.units.find(u => u.id === '18E')!.disc).toBe(0); no(S(), 'agent', { ...h, disc: 11 }, /largest request/)
  })
})
describe('targets', () => {
  it('are set by the named manager or somebody above', () => { let s = S(); no(s, 'seller', { t: 'goalSet', key: 'seller', value: 9 }, /can set/); no(s, 'showroom', { t: 'goalSet', key: 'sr1', value: 9 }, /can set/); no(s, 'md_trading', { t: 'goalSet', key: 'trading', value: 9 }, /can set/); no(s, 'ceo', { t: 'goalSet', key: 'margin', value: 90 }, /between 1 and 80/); s = go(s, 'md_trading', { t: 'goalSet', key: 'sr1', value: 200_000 }); s = go(s, 'ceo', { t: 'goalSet', key: 'fitness', value: 3_000_000 }); expect(s.control.goals).toMatchObject({ sr1: 200_000, fitness: 3_000_000 }) })
  it('every target has a start value and a number to compare', () => { const s = S(); for (const g of GOALS) { expect(s.control.goals[g.key], g.key).toBeGreaterThan(0); if (g.now) expect(Number.isFinite(g.now(s)), g.key).toBe(true) } })
})
describe('access', () => {
  it('a page taken away also stops its work', () => { let s = go(S(), 'md_trading', { t: 'pageSet', role: 'seller', page: '/sales', on: false }); expect(pagesOf(s, 'seller')).not.toContain('/sales'); no(s, 'seller', sale, /taken away/); s = go(s, 'md_trading', { t: 'pageSet', role: 'seller', page: '/sales', on: true }); expect(go(s, 'seller', sale).sales[0].sku).toBe('ELB25') })
  it('an added page can be read, its work stays with the job', () => { const s = go(S(), 'ceo', { t: 'pageSet', role: 'seller', page: '/inventory', on: true }); expect(pagesOf(s, 'seller')).toContain('/inventory'); no(s, 'seller', { t: 'countAsk', skus: ['PPR25'] }, /Only the/) })
  it('only for people below, and only pages of the own company', () => {
    const s = S(), a = { t: 'pageSet', role: 'seller', page: '/stock', on: false }; for (const w of ['showroom', 'cfo', 'md_fitness', 'seller'] as RoleId[]) no(s, w, a, /Only the head/); no(s, 'ceo', { ...a, role: 'ceo' }, /Only the head/); no(s, 'md_trading', { ...a, role: 'md_trading' }, /Only the head/)
    no(s, 'ceo', { ...a, page: '/payroll', on: true }, /cannot be given/); no(s, 'ceo', { ...a, page: '/units', on: true }, /cannot be given/); no(s, 'ceo', { ...a, page: '/approvals' }, /cannot be given/); no(s, 'ceo', { ...a, page: '/orders' }, /main page/); expect(staffOf('md_fitness').every(r => r.div === 'fitness')).toBe(true)
  })
})
describe('approval amounts', () => {
  it('only the chief executive, and always in order', () => { const a = { t: 'overSet', type: 'payment_cert', role: 'ceo', over: 7_000_000 }; no(S(), 'cfo', a, /Only the/); no(S(), 'ceo', { ...a, over: 900_000 }, /above/); no(S(), 'ceo', { ...a, role: 'cfo', over: 6_000_000 }, /below/); no(S(), 'ceo', { ...a, role: 'pm' }, /Choose a limit/); no(S(), 'ceo', { ...a, type: 'constructor' }, /Choose a limit/); const s = go(S(), 'ceo', a); expect(buildRoute('payment_cert', 6_000_000, 'qs', s.control).map(x => x.role)).not.toContain('ceo'); expect(buildRoute('payment_cert', 8_000_000, 'qs', s.control).map(x => x.role)).toContain('ceo') })
})
describe('what each person receives', () => {
  it('nothing of another company, and lists still work', () => {
    const s = S(); for (const r of ROLES) { const x = scope(s, r.id); expect(todos(x, r.id).map(t => t.id), r.id).toEqual(todos(s, r.id).map(t => t.id)); alerts(x); docs(x); if (r.div === 'central') continue; for (const k of ['money', 'journal', 'feed', 'papers', 'invoices', 'calls', 'buys'] as const) expect(x[k].every((e: any) => e.div === r.div), `${r.id} ${k}`).toBe(true); expect(x.reqs.every(q => q.div === r.div || q.steps.some(p => p.role === r.id)), r.id).toBe(true) }
    const a = scope(s, 'attendant'); expect([a.customers, a.units, a.quotes, a.journal, a.skus, a.boq].every(l => l.length === 0)).toBe(true); expect(scope(s, 'seller').units).toEqual([]); expect(scope(s, 'pm').customers).toEqual([])
  })
})
describe('credit and promised costs', () => {
  it('a cheque follows the credit rules', () => { const c = { ...sale, method: 'Cheque' }; no(S(), 'seller', { ...c, customer: 'Sample Hardware Shop, Adama' }, /days late/); no(S(), 'seller', { ...c, customer: 'Nobody' }, /registered/); const s = S(), ok = s.customers.find(x => x.late <= 30)!; ok.balance = ok.limit; no(s, 'seller', { ...c, customer: ok.name }, /credit limit/) })
  it('paying a contractor does not remove other promised costs', () => {
    let s = S(); const r = s.reqs.find(x => x.type === 'payment_cert' && x.status === 'waiting')!, c = s.certs.find(x => x.id === (r.data as any).cert)!, b = (x: State) => x.boq.find(v => v.code === c.boq)!, was = b(s).committed
    for (const k of ROLES) s.keys.push({ serial: 'T-' + k.id, role: k.id, jwk: { kty: 'EC', crv: 'P-256', x: '', y: '' }, from: 0, to: 9e15, status: 'valid' })
    for (let i = 0; i < 6 && s.reqs.find(x => x.id === r.id)!.status === 'waiting'; i++) { const st = s.reqs.find(x => x.id === r.id)!.steps.find(x => x.status === 'waiting')!; s = go(s, st.role, { t: 'decide', id: r.id, how: 'approve', sig: 'x', cert: { serial: 'T-' + st.role, value: 'x' } }) }
    expect(b(s).committed).toBe(was + c.gross); s = go(s, 'fin_construction', { t: 'certPay', id: c.id }); expect(b(s).committed).toBe(was); expect(budget(b(s))).toBeGreaterThan(0)
  })
})
