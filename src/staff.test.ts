import { describe, expect, it } from 'vitest'
import { act, RuleError, type Act } from './engine'
import { bal, checks } from './books'
import { docs, docsOf } from './trail'
import { DEPTS, expectedCash, role, ROLES, wage, withheld } from './rules'
import { seed } from './seed'
import { toCsv } from './csv'
import { view } from '../server/api'
import { scope } from './scope'
import type { RoleId, State } from './types'

const at = new Date(2026, 11, 28, 14, 0).getTime(), S = () => seed(at), go = (s: State, w: RoleId, a: Act) => { const n = act(s, w, a, at + 1000); act(scope(s, w), w, a, at + 1000); return n }
const no = (s: State, w: RoleId, a: Act, m: RegExp) => { expect(() => go(s, w, a)).toThrow(RuleError); expect(() => go(s, w, a)).toThrow(m) }
const agree = (s: State) => { for (const c of checks(s)) expect(Math.abs(c.books - c.work), c.name).toBeLessThanOrEqual(1); for (const e of s.journal) expect(e.lines.reduce((a, l) => a + l[1], 0)).toBe(0) }
const row = { div: 'trading', kind: 'service', doc: 'A1', party: 'Sample Garage', what: 'Truck repair', net: 20_000, vat: true, tin: true }

describe('paper bills', () => {
  it('holds back tax by the published limits', () => { expect(withheld('goods', 20_000, true)).toBe(0); expect(withheld('goods', 30_000, true)).toBe(900); expect(withheld('service', 10_000, true)).toBe(300); expect(withheld('service', 10_000, false)).toBe(3000); expect(withheld('wages', 90_000, true)).toBe(0) })
  it('needs the written total and refuses the same paper twice', () => {
    no(S(), 'book_trading', { t: 'papers', rows: [row], total: 22_000 }, /add up/); no(S(), 'book_trading', { t: 'papers', rows: [row, row], total: 46_000 }, /already typed/); no(S(), 'seller', { t: 'papers', rows: [row], total: 23_000 }, /Bookkeeper/)
    const s = go(S(), 'book_trading', { t: 'papers', rows: [row], total: 23_000 }); no(s, 'book_trading', { t: 'papers', rows: [{ ...row, doc: 'a1 ' }], total: 23_000 }, /already typed/)
  })
  it('goes bookkeeper, accountant, finance head inside one company, and the books agree', () => {
    let s = go(S(), 'book_trading', { t: 'papers', rows: [row], total: 23_000 }); const id = s.papers[0].id, k = (a: string) => bal(s, 'trading', a), b = [k('5220'), k('1600'), k('2120'), k('2000'), k('1010')]
    no(s, 'book_trading', { t: 'paperPost', id, acc: '5220' }, /accountant/); no(s, 'acct_fitness', { t: 'paperPost', id, acc: '5220' }, /accountant/); no(s, 'fin_trading', { t: 'paperPay', id }, /checks it first/); no(s, 'acct_trading', { t: 'paperPost', id, acc: '1010' }, /cost belongs/)
    s = go(s, 'acct_trading', { t: 'paperPost', id, acc: '5220' }); expect([k('5220'), k('1600'), k('2120'), k('2000')].map((n, i) => n - b[i])).toEqual([20_000, 3000, -600, -22_400]); no(s, 'acct_trading', { t: 'paperPost', id, acc: '5220' }, /already/)
    for (const w of ['acct_trading', 'fin_fitness', 'finance'] as RoleId[]) no(s, w, { t: 'paperPay', id }, /Finance Head, Trading/); s = go(s, 'fin_trading', { t: 'paperPay', id }); expect(k('1010') - b[4]).toBe(-22_400); no(s, 'fin_trading', { t: 'paperPay', id }, /checks it first/); agree(s)
    const due = -bal(s, 'trading', '2120'); s = go(s, 'fin_trading', { t: 'taxPay', div: 'trading', kind: 'held' }); expect(bal(s, 'trading', '2120')).toBe(0); expect(k('1010') - b[4]).toBe(-22_400 - due); agree(s)
  })
  it('comes back with a note and can be corrected', () => { let s = S(); const id = s.papers.find(p => p.div === 'trading' && p.status === 'entered')!.id; no(s, 'acct_trading', { t: 'paperBack', id, note: '' }, /Write what/); s = go(s, 'acct_trading', { t: 'paperBack', id, note: 'Wrong amount' }); s = go(s, 'book_trading', { t: 'paperFix', id, rows: [{ ...row, doc: 'Z9' }] }); expect(s.papers.find(p => p.id === id)).toMatchObject({ status: 'entered', net: 20_000, wht: 600 }) })
  it('lets an accountant settle only the bank lines of the own company', () => { const s = S(), f = s.feed.find(x => x.id === 'BL 81')!; no(s, 'acct_construction', { t: 'bankFee', id: f.id }, /accountant/); agree(go(s, 'acct_trading', { t: 'bankFee', id: f.id })) })
})
describe('cash desk', () => {
  it('takes slips out of the drawer and the books', () => {
    const s0 = S(), e = expectedCash(s0, 'sr1'), n = Math.min(500, e); expect(n).toBeGreaterThan(0); no(s0, 'cashier', { t: 'slip', to: 'Driver', what: 'Taxi', amount: 3001, acc: '5210' }, /at most/); no(s0, 'seller', { t: 'slip', to: 'Driver', what: 'Taxi', amount: 5, acc: '5210' }, /Cashier/)
    let s = go(s0, 'cashier', { t: 'slip', to: 'Driver', what: 'Taxi', amount: n, acc: '5210' }); expect(expectedCash(s, 'sr1')).toBe(e - n); agree(s)
    s = go(s, 'cashier', { t: 'cashClose', counted: e - n }); no(s, 'cashier', { t: 'slip', to: 'Driver', what: 'Taxi', amount: 1, acc: '5210' }, /closed/)
  })
})
describe('site staff', () => {
  it('sends the day once, with everybody marked, to the accountant', () => {
    let s = S(); no(s, 'timekeeper', { t: 'sheetSend' }, /not marked/); no(s, 'engineer', { t: 'mark', marks: {} }, /Timekeeper/); no(s, 'timekeeper', { t: 'mark', marks: { [s.crew[0].id]: { d: 1, ot: 9 } } }, /between 0 and 4/)
    s = go(s, 'timekeeper', { t: 'mark', marks: Object.fromEntries(s.crew.map((w, i) => [w.id, { d: i ? 1 : 0, ot: i === 1 ? 2 : 0 }])) }); const sum = s.crew.reduce((a, w) => a + wage(w.rate, s.marks[w.id]), 0); s = go(s, 'timekeeper', { t: 'sheetSend' })
    expect(s.papers[0]).toMatchObject({ kind: 'wages', net: sum, div: 'construction' }); no(s, 'timekeeper', { t: 'mark', marks: {} }, /already sent/); agree(go(s, 'acct_construction', { t: 'paperPost', id: s.papers[0].id, acc: '5100' }))
  })
  it('never gives out more than the store holds', () => { const s = S(); no(s, 'site_store', { t: 'siteOut', sku: 'PPR25', qty: 261, to: 'Pipe team', place: 'Floor 12' }, /only 260/); expect(go(s, 'site_store', { t: 'siteOut', sku: 'PPR25', qty: 60, to: 'Pipe team', place: 'Floor 12' }).site.PPR25).toBe(200); no(s, 'site_store', { t: 'siteCount', sku: 'PPR25', count: 250, why: '' }, /Write why/) })
})
describe('gym and spa staff', () => {
  it('records a check up only for own members', () => { const s = S(), m = s.coached.find(k => s.checkups.every(c => c.member !== k || at - c.at > 8 * 864e5))!; const a = { t: 'checkup', member: m, weight: 70, waist: 80, push: 12 }; expect(go(s, 'trainer', a).checkups[0]).toMatchObject({ weight: 70 }); no(s, 'trainer', { ...a, member: 'M1000' }, /somebody else/); no(s, 'trainer', { ...a, weight: NaN }, /Weight/); no(s, 'reception', a, /Trainer/) })
  it('takes the products used off the shelf once', () => { let s = S(); const b = s.bookings.find(x => x.therapist === 'Senait' && x.status === 'arrived') || s.bookings.find(x => x.therapist === 'Senait')!; b.status = 'arrived'; const oil = s.supplies[0].left, a = { t: 'treated', id: b.id, used: { oil: 40, towel: 2 }, note: 'Quiet room' }; s = go(s, 'therapist', a); expect(s.supplies[0].left).toBe(oil - 40); no(s, 'therapist', a, /arrived first/) })
  it('keeps body measurements and day wages with the people who need them', () => { const s = S(); expect(view(s, 'ceo').checkups).toEqual([]); expect(view(s, 'trainer').checkups.length).toBeGreaterThan(0); expect(view(s, 'seller').crew).toEqual([]); expect(view(s, 'timekeeper').crew.length).toBeGreaterThan(0) })
})
describe('downloads', () => { it('writes safe rows', () => { const x = toCsv([['a,b', 'say "hi"', -5, undefined, '=SUM(A1)', 'ሰላም']]); expect(x).toBe('\ufeff"a,b","say ""hi""",-5,,\'=SUM(A1),ሰላም\r\n') }) })
it('every job has a home page of its own', () => { for (const r of ROLES) expect(role(r.id).pages).toContain(r.home) })

describe('each company has its own money team', () => {
  it('lets a bookkeeper type only for the own company', () => { no(S(), 'book_fitness', { t: 'papers', rows: [row], total: 23_000 }, /own company/); expect(go(S(), 'book_fitness', { t: 'papers', rows: [{ ...row, div: 'fitness' }], total: 23_000 }).papers[0]).toMatchObject({ div: 'fitness', by: 'book_fitness' }) })
  it('needs the head of the company for a large bill', () => {
    let s = S(); const id = s.papers.find(p => p.net === 265_000)!.id; no(s, 'fin_trading', { t: 'paperPay', id }, /agrees first/); no(s, 'md_fitness', { t: 'paperOk', id }, /does not wait/)
    const b = go(s, 'md_trading', { t: 'paperNo', id, note: 'Ask for a second price' }); expect(b.papers.find(p => p.id === id)!.status).toBe('entered'); agree(b)
    s = go(s, 'md_trading', { t: 'paperOk', id }); s = go(s, 'fin_trading', { t: 'payMany', rows: [id] }); expect(s.papers.find(p => p.id === id)!.status).toBe('paid'); agree(s)
  })
  it('takes cash from the drawer to the bank with two people', () => {
    let s = S(); no(s, 'cashier', { t: 'bankIn', ref: 'DP50001' }, /close the drawer/); s = go(s, 'cashier', { t: 'cashClose', counted: expectedCash(s, 'sr1') }); s = go(s, 'cashier', { t: 'bankIn', ref: 'DP50001' }); const d = s.drops[0]
    no(s, 'cashier', { t: 'bankSeen', id: d.id }, /Finance Head/); const c = bal(s, 'trading', '1000'); s = go(s, 'fin_trading', { t: 'bankSeen', id: d.id }); expect(bal(s, 'trading', '1000')).toBe(c - d.amount); no(s, 'fin_trading', { t: 'bankSeen', id: d.id }, /already/); agree(s)
  })
  it('keeps the office cash and the gym drawer apart', () => {
    let s = S(); const f = s.float; expect(expectedCash(s, 'office')).toBe(f); s = go(s, 'cashier_construction', { t: 'slip', to: 'Hardware shop', what: 'Nails', amount: 900, acc: '5200' }); expect(expectedCash(s, 'office')).toBe(f - 900); s = go(s, 'fin_construction', { t: 'refill' }); expect(s.float).toBe(40_000); agree(s)
    const e = expectedCash(s, 'gym'), b = s.bookings.find(x => x.status === 'arrived') || s.bookings.find(x => x.status === 'booked')!; b.status = 'arrived'; b.ready = at; s = go(s, 'cashier_fitness', { t: 'bookMove', id: b.id, to: 'done', method: 'Cash' }); expect(expectedCash(s, 'gym')).toBeGreaterThan(e); agree(s)
  })
  it('settles a cash difference once and writes it in the books', () => { let s = S(); s = go(s, 'cashier_construction', { t: 'cashClose', counted: s.float - 100, reason: 'Lost receipt' }); const a = { t: 'closeSeen', loc: 'office', day: s.day, note: 'Taken from the next pay' }; no(s, 'fin_trading', a, /Construction/); const f = s.float; s = go(s, 'fin_construction', a); expect(s.float).toBe(f - 100); agree(s); no(s, 'fin_construction', a, /Nothing to settle/) })
  it('refuses to record a construction bill in the fitness books', () => { const s = S(), id = s.papers.find(p => p.div === 'construction' && p.status === 'posted')!.id; no(s, 'fin_fitness', { t: 'paperPay', id }, /Construction/) })
})
describe('small purchases', () => {
  const q = (n: number) => [{ party: 'Shop One', price: n }, { party: 'Shop Two', price: n + 5000 }, { party: 'Shop Three', price: n + 9000 }]
  it('go through three offers, one choice and one bill', () => {
    let s = go(S(), 'foreman', { t: 'buyAsk', what: 'Rope', qty: 3, unit: 'pieces', place: 'Floor 19' }); const id = s.buys[0].id; no(s, 'purchaser', { t: 'buyQuote', id, quotes: q(9000).slice(1) }, /Three offers/); no(s, 'sup_fitness', { t: 'buyQuote', id, quotes: q(9000) }, /Purchaser/)
    s = go(s, 'purchaser', { t: 'buyQuote', id, quotes: q(9000) }); no(s, 'purchaser', { t: 'buyAgree', id, pick: 0 }, /Finance Head/); no(s, 'fin_construction', { t: 'buyAgree', id, pick: 1 }, /not the lowest/); s = go(s, 'fin_construction', { t: 'buyAgree', id, pick: 0 }); s = go(s, 'purchaser', { t: 'buyDone', id, doc: 'R 1' }); expect(s.papers[0]).toMatchObject({ div: 'construction', status: 'entered', net: 9000 }); agree(go(s, 'acct_construction', { t: 'paperPost', id: s.papers[0].id, acc: '5200' }))
  })
  it('need the head above the limit', () => { let s = S(); const id = s.buys.find(b => b.status === 'boss')!.id; no(s, 'purchaser', { t: 'buyDone', id, doc: 'R 2' }, /decides first/); no(s, 'md_trading', { t: 'buyOk', id, yes: true }, /Construction/); no(s, 'md_construction', { t: 'buyOk', id, yes: false }, /Write why/); s = go(s, 'md_construction', { t: 'buyOk', id, yes: true }); expect(s.buys.find(b => b.id === id)!.status).toBe('agreed') })
  it('put spa products on the shelf when they are bought', () => { let s = S(); const n = s.supplies[0].left; s = go(s, 'sup_fitness', { t: 'buyAsk', what: 'Oil', qty: 500, unit: 'ml', place: 'Spa', supply: s.supplies[0].id }); const id = s.buys[0].id; s = go(s, 'sup_fitness', { t: 'buyQuote', id, quotes: q(4000) }); s = go(s, 'fin_fitness', { t: 'buyAgree', id, pick: 0 }); s = go(s, 'sup_fitness', { t: 'buyDone', id, doc: 'R 3' }); expect(s.supplies[0].left).toBe(n + 500) })
})
describe('field jobs', () => {
  it('collects from a late customer', () => { let s = S(); const c = s.customers.find(x => x.id === 'K4')!; s = go(s, 'collector', { t: 'call', key: 'K4', text: 'Pays tomorrow', promise: at + 864e5 }); no(s, 'collector', { t: 'collect', key: 'K4', amount: c.balance + 1, method: 'Bank transfer', ref: 'FT9001' }, /owes only/); s = go(s, 'collector', { t: 'collect', key: 'K4', amount: c.balance, method: 'Bank transfer', ref: 'FT9001' }); expect(s.customers.find(x => x.id === 'K4')).toMatchObject({ balance: 0, late: 0 }); agree(s); no(s, 'sales_head', { t: 'call', key: 'K4', text: 'Hello there' }, /Choose who/) })
  it('needs a reason when a team did not finish', () => { let s = S(); no(s, 'foreman', { t: 'planEnd', team: 'Block team', result: 'part' }, /stopped the work/); s = go(s, 'foreman', { t: 'planEnd', team: 'Block team', result: 'done' }); no(s, 'foreman', { t: 'planSet', team: 'Block team', work: 'More walls', place: 'Floor 13' }, /already reported/) })
  it('saves a round and solves a fault', () => { let s = S(); s = go(s, 'attendant', { t: 'round', sauna: 82, steam: 45, ok: [] }); no(s, 'attendant', { t: 'round', sauna: 82, steam: 45, ok: [] }, /20 minutes/); s = go(s, 'attendant', { t: 'faultNew', what: 'Lamp is broken', place: 'Studio' }); no(s, 'attendant', { t: 'faultFix', id: s.faults[0].id, how: 'New lamp' }, /Supervisor/); expect(go(s, 'sup_fitness', { t: 'faultFix', id: s.faults[0].id, how: 'New lamp' }).faults[0].fixed).toBeTruthy() })
  it('asks the warehouse for several items at once', () => { const s = S(), k = s.skus.filter(x => x.stock.wh > 50).slice(0, 2).map(x => ({ sku: x.id, qty: 2 })); expect(go(s, 'showroom', { t: 'moveNew', to: 'sr1', lines: k }).moves[0].lines).toHaveLength(2); no(s, 'showroom', { t: 'moveNew', to: 'sr2', lines: k }, /own showroom/) })
})
describe('paper trail', () => {
  it('shows one open desk for every open paper, inside the own company', () => { const s = S(); for (const d of docs(s)) { expect(d.stops.filter(x => x.state === 'now' || x.state === 'back').length, d.id).toBeLessThanOrEqual(1); expect(d.stops.every(x => x.text), d.id).toBe(true) } for (const w of ['md_fitness', 'fin_trading', 'book_construction'] as RoleId[]) expect(docsOf(s, w).every(d => d.div === role(w).div)).toBe(true) })
  it('puts every job in one department of its own company', () => { const all = Object.entries(DEPTS).flatMap(([d, l]) => l.flatMap(x => x[1].map(r => [d, r]))); expect(all).toHaveLength(ROLES.length); for (const [d, r] of all) expect(role(r as RoleId).div).toBe(d) })
})
