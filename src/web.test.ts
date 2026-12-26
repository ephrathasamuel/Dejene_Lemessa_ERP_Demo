import { describe, expect, it } from 'vitest'
import { act, RuleError } from './engine'
import { bal, checks, results } from './books'
import { certPay, payable, todos } from './rules'
import { seed } from './seed'
import { enquire, FLOORS, LEAD, WebError } from './web'
import { handle, memory, view } from '../server/api'
import type { RoleId } from './types'

const at = new Date(2026, 11, 28, 14, 0).getTime(), S = () => seed(at), who = { name: 'Test Visitor', phone: '0922000111' }
const quote = { kind: 'quote', ...who, lines: [{ sku: 'PPR25', qty: 40 }] }, home = { kind: 'home', ...who, beds: 2, floor: 'mid', visit: true }, gym = { kind: 'gym', ...who, plan: 'Monthly' }
const no = (a: any, m: RegExp, s = S()) => { expect(() => enquire(s, a, at)).toThrow(WebError); expect(() => enquire(s, a, at)).toThrow(m) }

describe('website requests', () => {
  it('takes the three kinds and leaves the old copy alone', () => { const s = S(), n = s.leads.length; for (const a of [quote, home, gym]) { const x = enquire(s, a, at); expect(x.leads[0]).toMatchObject({ kind: a.kind, status: 'new' }) } expect(s.leads.length).toBe(n) })
  it('refuses what is missing or invented', () => {
    no(null, /could not/); no({ ...gym, kind: 'constructor' }, /could not/); no({ ...gym, website: 'x' }, /could not/); no({ ...gym, name: 'A' }, /name/); no({ ...gym, phone: '12' }, /phone/); no({ ...gym, plan: 'toString' }, /plan/); no({ ...home, beds: 9 }, /bedrooms/); no({ ...home, floor: 'roof' }, /floor/)
    no({ ...quote, lines: [] }, /at least one/); no({ ...quote, lines: [{ sku: 'X', qty: 1 }] }, /list/); for (const qty of [0, -1, 1.5, 1e9, '5', NaN]) no({ ...quote, lines: [{ sku: 'PPR25', qty }] }, /quantity/); no({ ...quote, lines: [quote.lines[0], quote.lines[0]] }, /once/)
  })
  it('counts one phone as one person, and stops at three a day', () => { let s = S(); s = enquire(s, gym, at); s = enquire(s, { ...gym, phone: '+251 922 000 111' }, at); expect(s.leads[0].phone).toBe('0922000111'); s = enquire(s, home, at); no(quote, /already have/, s) })
  it('stops when a day is full', () => { let s = S(); for (let i = 0; i < 70 && s.leads.length < 80; i++) try { s = enquire(s, { ...gym, phone: '09' + String(30000000 + i) }, at) } catch { break } no(gym, /Many requests/, s) })
  it('keeps only known fields and short text', () => { const l = enquire(S(), { ...gym, note: 'x'.repeat(900), by: 'ceo', status: 'done', id: 'Z' }, at).leads[0]; expect(l.note!.length).toBe(300); expect(l.status).toBe('new'); expect(l.by).toBeUndefined(); expect(l.id).not.toBe('Z') })
  it('sample requests obey the same rules', () => { for (const { kind, name, phone, note, lines, beds, floor, visit, plan } of S().leads) expect(() => enquire({ ...S(), leads: [] }, { kind, name, phone, note, lines, beds, floor, visit, plan }, at)).not.toThrow(); expect(FLOORS.length).toBe(4) })
  it('only the right desk answers, once', () => {
    const s = S(), h = s.leads.find(l => l.kind === 'home')!, a = { t: 'leadDone', id: h.id, answer: 'Visit on Friday' }; for (const w of ['seller', 'reception', 'ceo'] as RoleId[]) expect(() => act(s, w, a, at)).toThrow(RuleError)
    const x = act(s, 'agent', a, at); expect(x.leads.find(l => l.id === h.id)).toMatchObject({ status: 'done', by: 'agent' }); expect(() => act(x, 'agent', a, at)).toThrow(/already/); expect(todos(s, 'agent').some(t => t.to === '/units?web=1')).toBe(true)
  })
  it('a proforma or a membership closes its request', () => {
    const s = S(), q = s.leads.find(l => l.kind === 'quote')!, g = s.leads.find(l => l.kind === 'gym')!
    const x = act(s, 'reception', { t: 'join', name: g.name, phone: g.phone, plan: g.plan, method: 'Cash', lead: g.id }, at); expect(x.leads.find(l => l.id === g.id)!.answer).toMatch(/^Member/); expect(() => act(s, 'reception', { t: 'join', name: g.name, phone: g.phone, plan: g.plan, method: 'Cash', lead: q.id }, at)).toThrow(RuleError)
  })
  it('each company sees only its own requests', () => { const s = S(); for (const w of ['seller', 'agent', 'reception', 'ceo', 'cashier', 'pm', 'stock'] as RoleId[]) { const seen = view(s, w).leads; expect(seen.length).toBe(s.leads.filter(l => LEAD[l.kind].see.includes(w)).length) } expect(view(s, 'pm').leads).toEqual([]) })
})
describe('website on the server', () => {
  const post = (kv: any, b: any) => handle(new Request('http://x/api/state', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }), kv)
  it('answers a visitor with the number only', async () => { const kv = memory(), r = await post(kv, { enquiry: gym }); expect(r.status).toBe(200); expect(Object.keys(await r.json())).toEqual(['id']); for (let i = 0; i < 2; i++) await post(kv, { enquiry: gym }); const f = await post(kv, { enquiry: gym }); expect(f.status).toBe(409); expect(Object.keys(await f.json())).toEqual(['error']) })
  it('loses nothing when several people send together', async () => { const kv = memory(), r = await Promise.all([1, 2, 3, 4].map(i => post(kv, { enquiry: { ...gym, phone: '092200020' + i } }))); const ok = r.filter(x => x.status === 200), ids = await Promise.all(ok.map(async x => (await x.json()).id)); expect(ok.length).toBe(4); expect(new Set(ids).size).toBe(4) })
})
describe('money shown to the directors', () => {
  it('a certificate pays what is left after the deductions', () => {
    const p = certPay(7_860_000); expect(p.net).toBe(5_659_200); expect(p.gross).toBe(p.held + p.advance + p.tax + p.net)
    const s = S(), r = s.reqs.find(x => x.type === 'payment_cert' && x.status === 'waiting')!; expect(payable(r)!.net).toBe(certPay(payable(r)!.gross).net)
  })
  it('group results are the companies together, and the books agree', () => { const s = S(), r = results(s); expect(r.group.net).toBe(r.group.before - r.group.tax); expect(r.group.tax).toBe(r.trading.tax + r.construction.tax + r.fitness.tax); expect(r.construction.tax).toBe(0); expect(r.group.income).toBeLessThanOrEqual(r.trading.income + r.construction.income + r.fitness.income); for (const c of checks(s)) expect(Math.abs(c.books - c.work), c.name).toBeLessThanOrEqual(1); expect(bal(s, 'trading', '1010')).toBeGreaterThan(0) })
})
