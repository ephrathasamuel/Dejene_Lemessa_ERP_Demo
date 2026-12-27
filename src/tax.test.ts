import { describe, expect, it } from 'vitest'
import { bal, checks, payMonth, results } from './books'
import { roll } from './days'
import { act, tick } from './engine'
import { cashOf, DAY, dayKey, monthMoney, series, todos } from './rules'
import { scope } from './scope'
import { seed } from './seed'
import { addMonth, checker, credit, filingOf, KINDS_TAX, lastDay, maker, report, taxMonths, taxWork } from './tax'
import type { Div, RoleId, State } from './types'
import { handle, memory } from '../server/api'
import { passOf, USER } from './auth'

const at = new Date(2026, 11, 26, 11).getTime(), S = (t = at) => seed(t), M = '2026-11', D: Div[] = ['trading', 'construction', 'fitness']
const go = (s: State, who: RoleId, a: any, t = at) => { act(scope(s, who), who, a, t); return act(s, who, a, t) }, no = (s: State, who: RoleId, a: any, m: RegExp, t = at) => expect(() => act(s, who, a, t)).toThrow(m)
const agree = (s: State) => { for (const c of checks(s)) expect(Math.abs(c.books - c.work), c.name).toBeLessThan(1) }
let n = 0; const send = (s: State, k: any, d: Div, m = M, t = at) => { s = go(s, maker(k, d), { t: 'taxReady', kind: k, div: d, month: m }, t); const id = filingOf(s, k, d, m)!.id; s = go(s, checker(k, d), { t: 'taxOk', id }, t); return go(s, checker(k, d), { t: 'taxSent', id, ref: 'MOR ' + (9000 + ++n) }, t) }

describe('tax reports', () => {
  it('the sample month agrees with the books in every company and at any date', () => {
    for (const t of [at, new Date(2026, 11, 1, 7).getTime(), new Date(2027, 0, 3, 12).getTime(), new Date(2027, 2, 15, 12).getTime(), new Date(2027, 7, 1, 9).getTime()]) {
      const s = S(t), m = addMonth(s.day.slice(0, 7), -1); agree(s)
      for (const e of s.journal) expect(e.lines.reduce((a, l) => a + l[1], 0), e.ref).toBe(0)
      for (const d of D) {
        const v = report(s, 'vat', d, m); expect(v.problems.filter(p => p.stop), d).toEqual([]); expect(v.tables[0].rows.reduce((a, r) => a + (r[6] as number), 0) - v.tables[1].rows.reduce((a, r) => a + (r[6] as number), 0)).toBe(v.due)
        for (const k of KINDS_TAX) expect(report(s, k, d, m).problems.filter(p => p.stop), k + d).toEqual([])
        expect(s.money.filter(x => x.div === d && x.dir === 'in' && dayKey(x.at).startsWith(m)).reduce((a, x) => a + x.amount, 0)).toBe(s.history[d].at(-1))
      }
    }
  })
  it('one person prepares, another agrees, and only then it is sent and paid', () => {
    let s = S(); const a = { t: 'taxReady', kind: 'vat', div: 'trading', month: M }, due = report(s, 'vat', 'trading', M).due, had = cashOf(s, 'trading'); expect(due).toBeGreaterThan(0)
    for (const w of ['fin_trading', 'acct_fitness', 'finance', 'seller'] as RoleId[]) no(s, w, a, /Accountant, Trading/); no(s, 'acct_trading', { ...a, month: '2026-12' }, /still running/); no(s, 'acct_trading', { ...a, month: '2020-01' }, /Choose/)
    s = go(s, 'acct_trading', a); const id = s.filings[0].id; no(s, 'acct_trading', a, /already prepared/); no(s, 'acct_trading', { t: 'taxOk', id }, /Finance Head/); no(s, 'fin_trading', { t: 'taxSent', id, ref: 'MOR 1' }, /Agree/)
    s = go(s, 'fin_trading', { t: 'taxOk', id }); no(s, 'fin_trading', { t: 'taxSent', id, ref: '' }, /number/); s = go(s, 'fin_trading', { t: 'taxSent', id, ref: 'mor 1234' }); expect(s.filings[0].sent!.ref).toBe('MOR 1234'); expect(had - cashOf(s, 'trading')).toBe(due); agree(s); no(s, 'fin_trading', { t: 'taxSent', id, ref: 'MOR 99' }, /already sent/); no(s, 'fin_trading', { t: 'taxBack', id, note: 'late' }, /already sent/)
  })
  it('a report goes back with a note, and a changed figure needs a new report', () => {
    let s = go(S(), 'acct_trading', { t: 'taxReady', kind: 'held', div: 'trading', month: M }); const id = s.filings[0].id, p = s.papers.find(x => x.div === 'trading' && x.status === 'paid' && x.tno)!
    let b = go(s, 'fin_trading', { t: 'taxBack', id, note: 'Wrong tax number' }); no(b, 'fin_trading', { t: 'taxOk', id }, /does not wait/); b = go(b, 'acct_trading', { t: 'taxReady', kind: 'held', div: 'trading', month: M }); expect(b.filings.find(f => f.id === id)!.back).toBeUndefined()
    s = go(s, 'acct_trading', { t: 'tinSet', what: 'paper', id: p.id, tin: '1234567890' }); no(s, 'fin_trading', { t: 'taxOk', id }, /changed/); s = go(s, 'acct_trading', { t: 'taxReady', kind: 'held', div: 'trading', month: M }); go(s, 'fin_trading', { t: 'taxOk', id })
  })
  it('a missing number stops the report, and only the right person writes it', () => {
    const s = S(); s.firms.trading = ''; no(s, 'acct_trading', { t: 'taxReady', kind: 'vat', div: 'trading', month: M }, /company is missing/); no(s, 'acct_trading', { t: 'tinSet', what: 'firm', id: 'trading', tin: '12' }, /ten digits/); no(s, 'acct_fitness', { t: 'tinSet', what: 'firm', id: 'trading', tin: '1234567890' }, /this company/); no(s, 'acct_trading', { t: 'tinSet', what: 'staff', id: s.staff[0].id, tin: '1234567890' }, /HR/)
    const x = go(s, 'acct_trading', { t: 'tinSet', what: 'firm', id: 'trading', tin: '1234567890' }); go(x, 'acct_trading', { t: 'taxReady', kind: 'vat', div: 'trading', month: M }); const y = S(); y.staff.find(e => e.div === 'fitness')!.tin = undefined; no(y, 'hr', { t: 'taxReady', kind: 'wages', div: 'fitness', month: M }, /missing/)
  })
  it('sending everything of a month settles its taxes and nothing else', () => {
    let s = S(); const later = D.map(d => -report(s, 'held', d, '2026-12').due)
    for (const d of D) for (const k of ['vat', 'held', 'wages'] as const) s = send(s, k, d); agree(s); D.forEach((d, i) => { expect(bal(s, d, '2110')).toBe(0); expect(bal(s, d, '2120')).toBe(later[i]) }); for (const w of ['hr', 'finance', 'acct_trading', 'fin_fitness'] as RoleId[]) expect(taxWork(s, w)).toEqual([])
    const c = credit(s, 'construction', '2026-12'); expect(c).toBeGreaterThan(0); expect(bal(s, 'construction', '1600') + bal(s, 'construction', '2100')).toBe(c + report(s, 'vat', 'construction', '2026-12').sums.find(x => x[0] === 'VAT on purchases')![1])
    /* The next month: earlier first, and the books are empty of tax when all is sent. */
    const jan = new Date(2027, 0, 12, 10).getTime(); s = go(s, 'acct_trading', { t: 'tinSet', what: 'paper', id: 'BI 209', tin: '1111111111' }, jan); const due = report(s, 'vat', 'trading', '2026-12').due; s = send(s, 'vat', 'trading', '2026-12', jan); expect(bal(s, 'trading', '2100')).toBe(due < 0 ? 0 : 0); expect(bal(s, 'trading', '1600')).toBe(Math.max(0, -due)); agree(s)
  })
  it('an earlier VAT report goes first', () => { const jan = new Date(2027, 0, 12, 10).getTime(); let s = go(S(), 'acct_fitness', { t: 'taxReady', kind: 'vat', div: 'fitness', month: '2026-12' }, jan); const id = s.filings[0].id; s = go(s, 'fin_fitness', { t: 'taxOk', id }, jan); no(s, 'fin_fitness', { t: 'taxSent', id, ref: 'MOR 77' }, /earlier month/, jan) })
  it('salaries stay with HR and finance', () => { const s = S(); for (const w of ['fin_trading', 'acct_trading', 'md_trading'] as RoleId[]) { const v = scope(s, w); expect(v.filings).toEqual([]); expect(v.staff).toEqual([]) } expect(scope(s, 'finance').filings.length).toBe(3); expect(scope(s, 'seller').firms).toEqual({}); expect(scope(s, 'acct_fitness').journal.every(e => e.div === 'fitness')).toBe(true) })
  it('the last days follow the published rules', () => { expect([lastDay('vat', '2026-11'), lastDay('held', '2026-11'), lastDay('wages', '2026-12'), lastDay('pension', '2026-12'), lastDay('vat', '2027-01'), lastDay('held', '2027-01')]).toEqual(['2026-12-31', '2026-12-30', '2027-01-30', '2027-01-10', '2027-02-28', '2027-03-02']) })
  it('tells the right person what waits', () => { const s = S(); expect(todos(s, 'acct_trading').some(t => t.id.startsWith('tax vat trading'))).toBe(true); expect(todos(s, 'hr').some(t => t.id.startsWith('tax wages'))).toBe(true); expect(todos(s, 'seller').some(t => t.id.startsWith('tax'))).toBe(false) })
})

describe('data that goes on', () => {
  it('keeps the work of yesterday and clears only what belongs to one day', () => {
    let s = go(S(), 'seller', { t: 'saleNew', sku: 'WC01', qty: 1, disc: 0, method: 'Cash', customer: '' }); const sale = s.sales[0].id, steps = s.log.length, cash = cashOf(s, 'trading'), late = s.customers.find(c => c.id === 'K3')!.late
    s = tick(structuredClone(s), at + DAY); expect(s.day).toBe('2026-12-27'); expect(s.sales.some(x => x.id === sale)).toBe(true); expect(s.log.length).toBe(steps); expect(cashOf(s, 'trading')).toBe(cash); expect(s.marks).toEqual({}); expect(s.sheet).toBeNull(); expect(s.classes.every(c => dayKey(c.start) === s.day)).toBe(true); expect(s.customers.find(c => c.id === 'K3')!.late).toBe(late + 1); agree(s)
    s = go(s, 'timekeeper', { t: 'mark', marks: Object.fromEntries(s.crew.map(w => [w.id, { d: 1, ot: 0 }])) }, at + DAY); expect(go(s, 'timekeeper', { t: 'sheetSend' }, at + DAY).sheet).not.toBeNull()
  })
  it('a new month starts at zero and the old one moves to the monthly totals', () => {
    const s = S(), dec = monthMoney(s, 'trading'); roll(s, '2027-01-02'); s.now = new Date(2027, 0, 2, 9).getTime(); expect(monthMoney(s, 'trading')).toBe(0); expect(series(s, 'trading')).toHaveLength(6); expect(s.history.trading.at(-1)).toBe(dec); expect(payMonth(s)).toBe('2026-12'); expect(act(s, 'hr', { t: 'payNew' }, s.now).payruns[0].month).toBe('2026-12'); agree(s)
  })
  it('nobody opens it for months: totals stay right and old lines leave', () => {
    const s = S(), was = D.map(d => cashOf(s, d)), r = results(s).group.net; let x = s; for (const t of [40, 80, 130, 200, 260]) x = tick(structuredClone(x), at + t * DAY)
    expect(D.map(d => cashOf(x, d))).toEqual(was); expect(results(x).group.net).toBe(r); agree(x); expect(x.journal.length).toBeLessThan(12); expect(x.log.length).toBe(0); expect(JSON.stringify(x).length).toBeLessThan(400_000); expect(taxMonths(x)[0]).toBe(x.day.slice(0, 7))
    for (const w of ['ceo', 'fin_trading', 'reception', 'engineer', 'stock', 'hr'] as RoleId[]) { todos(x, w); scope(x, w) }
  })
  it('the shared copy also goes on, and a photo leaves with the reset', async () => {
    const kv = memory(), call = (b: any, k = '') => handle(new Request('http://x/api/state', { method: 'POST', body: JSON.stringify(b), headers: { authorization: 'Bearer ' + k } }), kv), into = async (w: RoleId) => (await (await call({ login: { user: USER[w], pass: passOf(w) } })).json()).token
    const real = Date.now, k = await into('book_trading'), ceo = await into('ceo'); const row = { div: 'trading', kind: 'service', doc: 'A77', party: 'Sample Garage', what: 'Repair', net: 1000, vat: false, tin: true, tno: '1234567890' }
    const b = await (await call({ action: { t: 'papers', rows: [row], total: 1000 } }, k)).json(), id = b.state.papers[0].id; expect(b.state.papers[0].tno).toBe('1234567890')
    const f = await (await call({ file: { ref: id, name: 'a.jpg', data: btoa(String.fromCharCode(0xff, 0xd8, 0xff, 0xe0, 1, 2, 3)) } }, k)).json(), key = f.state.files[0].key; expect(await kv.get('dl-demo:file:' + key)).toBeTruthy()
    try { Date.now = () => real() + 3 * DAY; const t = await into('book_trading'), n = await (await handle(new Request('http://x/api/state?rev=0', { headers: { authorization: 'Bearer ' + t } }), kv)).json(); expect(n.state.day).toBe(dayKey(real() + 3 * DAY)); expect(n.state.papers.some((p: any) => p.id === id)).toBe(true) } finally { Date.now = real }
    await call({ action: { t: 'reset' } }, ceo); expect(await kv.get('dl-demo:file:' + key)).toBeNull()
  })
})
