import type { Div, RoleId, State } from './types'
import { ACCT, BOOK, DAY, dayKey, FIN, HOUR, role, TILLS, withheld } from './rules'
import { paySum, post as book, splitVat } from './books'
import { markOf, report } from './tax'

/* The sample past: money and VAT of every working day of this month and the month before, so history and tax reports have something real to show. */
export const PAST = 'opening'
const rnd = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
const start = (t0: number, back: number) => { const d = new Date(t0); return new Date(d.getFullYear(), d.getMonth() - back, 1).getTime() }
/* One total, spread over the days. Sunday is quiet in the gym and closed in the showrooms. */
function spread(total: number, days: number[], r: () => number, sunday: number) {
  const w = days.map(t => (new Date(t).getDay() === 0 ? sunday : 0.7 + r() * 0.6)), all = w.reduce((a, b) => a + b, 0) || 1, out = w.map(x => Math.round(total * x / all)); out[w.findIndex(x => x > 0)] += total - out.reduce((a, b) => a + b, 0); return out
}
/* The past has its own entry numbers, so new papers go on with the numbers of today. */
const write = (s: State, at: number, f: () => void) => { const now = s.now, seq = s.seq; s.now = at; f(); s.now = now; s.seq = seq; s.journal[0].id = 'JE ' + (100 + s.journal.length) }

export function pastDays(s: State, t0: number) {
  const r = rnd(1907), m0 = start(t0, 0), list = (a: number, b: number) => { const o: number[] = []; for (let t = new Date(a); t.getTime() < b; t.setDate(t.getDate() + 1)) o.push(t.getTime()); return o }
  const before = list(start(t0, 1), m0), here = list(m0, t0), share = Math.max(0.06, (new Date(t0).getDate() - 1) / 30), days = here.some(t => new Date(t).getDay()) ? here : [t0]
  const put = (total: number, on: number[], div: Div, dir: 'in' | 'out', text: string, sunday: number) => spread(Math.round(total), on, r, sunday).forEach((n, i) => {
    if (!n) return; const at = on[i] + (on[i] === t0 ? 60e3 : 18 * HOUR); s.money.push({ at, div, dir, amount: n, text, ref: PAST }); if (dir === 'out' || div === 'construction') return
    const v = splitVat(n), ref = `DS ${dayKey(at).slice(2).replace(/-/g, '')}`
    write(s, at, () => (div === 'trading' ? book(s, div, ref, 'Sales of the day, all showrooms', [[1010, n], [4000, -v.net], [2100, -v.vat]]) : book(s, div, ref, 'Memberships and spa of the day', [[1010, n], [4100, -Math.round(v.net * 0.76)], [4110, -(v.net - Math.round(v.net * 0.76))], [2100, -v.vat]])))
  })
  const month = (div: Div) => s.history[div][s.history[div].length - 1]
  put(month('trading'), before, 'trading', 'in', 'Showroom and credit receipts', 0); put(month('fitness'), before, 'fitness', 'in', 'Memberships and spa', 0.6)
  for (const [div, n] of [['trading', 61e6], ['construction', 66e6], ['fitness', 1.9e6]] as const) put(n, before, div, 'out', 'Payments', 0)
  put(77e6 * share, days, 'trading', 'in', 'Showroom and credit receipts', days[0] === t0 ? 1 : 0); put(2.8e6 * share, days, 'fitness', 'in', 'Memberships and spa', 0.6)
  for (const [div, n] of [['trading', 54e6], ['construction', 71e6], ['fitness', 1.7e6]] as const) put(n * share, days, div, 'out', 'Payments', days[0] === t0 ? 1 : 0)
}

/* Paid bills, customs and salaries of the month before. The report for the pension was sent, the other three still wait. */
export function oldPapers(s: State, t0: number) {
  s.firms = { trading: '0000000001', construction: '0000000002', fitness: '0000000003' }; s.certs.forEach(c => { s.firms[c.contractor] ??= '00000007' + (11 + Object.keys(s.firms).length) })
  const m1 = start(t0, 1), at = (d: number, h = 15) => m1 + (d - 1) * DAY + h * HOUR, now = new Date(t0).getDate()
  const customs = (when: number, ref: string, vat: number) => write(s, when, () => book(s, 'trading', ref, `Customs, shipment ${ref}`, [[1600, vat], [1010, -vat]]))
  customs(at(12, 11), 'SH 2605', 6_914_000); if (now > 9) customs(start(t0, 0) + 7 * DAY + 11 * HOUR, 'SH 2606', 5_270_000)
  /* Sales of this morning are already in the opening figures of today, so they get their own line here. */
  for (const x of s.sales) if (x.status === 'done') write(s, x.at, () => book(s, 'trading', x.id, `Sale to ${x.customer}`, [[x.method === 'Credit' ? 1100 : x.method === 'Cash' ? 1000 : 1010, x.total], [4000, -x.net], [2100, -(x.total - x.net)]]))
  const P: [Div, 'goods' | 'service', string, string, string, number, string, number, boolean][] = [
    ['trading', 'service', '0372', 'Sample Security', 'Guards, the month before', 54_000, '5200', 5, true], ['trading', 'service', '0402', 'Sample Transport', 'Trucks to the showrooms', 86_000, '5210', 18, true], ['trading', 'goods', '5388', 'Sample Print House', 'Price lists', 31_500, '5230', 21, true],
    ['construction', 'goods', '3107', 'Sample Cement Supplier', 'Cement, 1,200 bags', 1_380_000, '5200', 9, true], ['construction', 'service', '0061', 'Sample Crane Service', 'Crane, monthly check', 42_000, '5220', 16, true], ['construction', 'service', '0019', 'Sample Watchman', 'Night guard of the yard', 12_000, '5200', 24, false],
    ['fitness', 'service', '1098', 'Sample Laundry', 'Towels, four weeks', 25_200, '5220', 14, true], ['fitness', 'goods', '8671', 'Sample Sport House', 'Mats and small weights', 64_000, '5200', 20, true],
  ]
  const no: Record<string, string> = { 'Sample Transport': '611', 'Sample Print House': '615', 'Sample Security': '617', 'Sample Sport House': '620', 'Sample Crane Service': '613' }
  P.forEach(([div, kind, doc, party, what, net, acc, d, tin], i) => {
    const vat = tin ? Math.round(net * 0.15) : 0, wht = withheld(kind, net, tin), id = 'BI ' + (181 + i), pay = net + vat - wht
    s.papers.push({ id, batch: 'BT 17' + i, div, kind, doc, party, what, tin, tno: tin ? '0000000' + (no[party] || 640 + i) : undefined, acc, net, vat, wht, at: at(d), due: at(d) + 14 * DAY, by: BOOK[div], status: 'paid' })
    write(s, at(d), () => book(s, div, id, `${what}, ${party}`, [[acc, net], [1600, vat], [2120, -wht], [1010, -pay]]))
  })
  const run = s.payruns[0], sent = now > 9
  for (const div of ['trading', 'construction', 'fitness'] as Div[]) {
    const t = paySum(run.rows.filter(r => r.div === div)), when = run.at; write(s, when, () => book(s, div, run.id, `Salaries ${run.month}`, [[5100, t.gross + t.employer], [2110, -(t.tax + t.pension + t.employer)], [1010, -t.net]]))
    if (!sent) continue
    const r = report(s, 'pension', div, run.month), n = ['trading', 'construction', 'fitness'].indexOf(div), day = start(t0, 0) + 6 * DAY, tx = `TX ${501 + n}`
    write(s, day + 11 * HOUR, () => book(s, div, tx, `Pension report ${run.month}`, [[2110, r.due], [1010, -r.due]]))
    s.filings.push({ id: `RP ${501 + n}`, kind: 'pension', div, month: run.month, due: r.due, mark: markOf(r), by: 'hr', at: day + 9 * HOUR, ok: { by: 'finance', at: day + 10 * HOUR }, sent: { by: 'finance', at: day + 11 * HOUR, ref: `SAMPLE ${4401 + n}`, tx } })
  }
}

/* Who did what in the past weeks, read from the records themselves. */
export function pastSteps(s: State, t0: number) {
  const add = (at: number | undefined, who: RoleId | undefined, text: string, ref: string) => { if (at && who && at <= s.now && at >= start(t0, 1) && !s.log.some(x => x.ref === ref && x.text === text)) s.log.push({ at, role: who, text, ref }) }
  for (const p of s.papers) { if (p.batch !== 'Attendance') add(p.at, p.by, `Typed 1 papers, Br ${(p.net + p.vat).toLocaleString('en-US')}`, p.id); if (['posted', 'paid'].includes(p.status)) add(Math.min(p.at + 2 * HOUR, s.now), ACCT[p.div], `Checked paper ${p.id} into the books`, p.id); if (p.status === 'paid') add(p.at + 3 * DAY, FIN[p.div], `Paid ${p.id}, Br ${(p.net + p.vat - p.wht).toLocaleString('en-US')}`, p.id) }
  for (const o of s.orders) add(o.at, o.by, `Sent request ${o.id} to the warehouse`, o.id)
  for (const t of s.trips) { add(t.at, 'store', `Picked the goods, delivery note ${t.id}`, t.order); add(t.sentAt, 'dispatch', `${t.truck} left with ${t.id}`, t.order); add(t.gotAt, 'dispatch', `Signed slip of ${t.id} is back`, t.id) }
  for (const r of s.reports) add(r.at, 'engineer', `Sent daily report ${r.id}`, r.id)
  for (const c of s.closes) add(new Date(c.day + 'T18:30').getTime(), c.by, `Closed ${TILLS[c.loc].name} cash at Br ${c.counted.toLocaleString('en-US')}`, 'Cash')
  for (const c of s.counts) add(c.done, 'store', `Counted ${c.id}`, c.id)
  for (const a of s.assets) add(a.seen, a.seenBy, `Saw ${a.name} at ${a.place}`, a.id)
  for (const l of s.leaves) if (l.done) add(l.done, l.doneBy, `${l.status === 'yes' ? 'Agreed to' : 'Said no to'} the days off of ${s.people.find(p => p.id === l.who)?.name}`, l.id)
  for (const f of s.filings) { add(f.at, f.by, `Prepared ${f.id}, Pension report`, f.id); add(f.ok?.at, f.ok?.by, `Agreed to ${f.id}, Pension report`, f.id); add(f.sent?.at, f.sent?.by, `Sent ${f.id}, Pension report`, f.id) }
  s.log = s.log.filter(x => role(x.role)).sort((a, b) => b.at - a.at)
}
