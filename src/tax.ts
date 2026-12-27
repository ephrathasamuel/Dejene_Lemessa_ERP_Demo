import type { Div, Filing, RoleId, State, TaxKind } from './types'
import { fingerprint, FIN, num, role } from './rules'

/* The monthly tax reports. Every figure is read from the books or the paid salaries, so a report always agrees with them.
   Contents and last days follow published summaries. The tax office has its own forms, so an accountant must compare them once. */
export const TAX: Record<TaxKind, { name: string; about: string; to: string }> = {
  vat: { name: 'VAT report', about: 'VAT on sales less VAT on purchases', to: 'Ministry of Revenues' },
  held: { name: 'Tax held back from suppliers', about: '3% of large bills, 30% without a tax number', to: 'Ministry of Revenues' },
  wages: { name: 'Income tax of the staff', about: 'Taken from the salaries of the month', to: 'Ministry of Revenues' },
  pension: { name: 'Pension report', about: '7% from the staff, 11% from the company', to: 'Pension fund of private companies' },
}
/* The sign in page of the tax office. It answered on 27 December 2026. */
export const PORTAL = 'https://etax.mor.gov.et'
export const KINDS_TAX = Object.keys(TAX) as TaxKind[]
export const SALARY: TaxKind[] = ['wages', 'pension']
export const maker = (k: TaxKind, d: Div): RoleId => (SALARY.includes(k) ? 'hr' : `acct_${d}` as RoleId)
export const checker = (k: TaxKind, d: Div): RoleId => (SALARY.includes(k) ? 'finance' : FIN[d])

const p2 = (n: number) => String(n).padStart(2, '0')
const key = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
export const monthOfTime = (t: number) => key(new Date(t)).slice(0, 7)
export const addMonth = (m: string, n: number) => key(new Date(Number(m.slice(0, 4)), Number(m.slice(5)) - 1 + n, 1, 12)).slice(0, 7)
/* Last day to send. The sources differ for the pension, so the earlier day is used. */
export function lastDay(k: TaxKind, m: string) {
  const y = Number(m.slice(0, 4)), n = Number(m.slice(5))
  return key(k === 'vat' ? new Date(y, n + 1, 0, 12) : k === 'pension' ? new Date(y, n, 10, 12) : new Date(y, n, 30, 12))
}
export const isTin = (x: unknown): x is string => typeof x === 'string' && /^\d{10}$/.test(x)
export const sampleTin = (x: string) => x.startsWith('0000')

export type Cell = string | number
export interface Table { name: string; head: string[]; nums: number[]; rows: Cell[][] }
export interface Problem { text: string; stop: boolean; fix?: 'firm' | 'paper' | 'staff'; id?: string }
export interface Report { kind: TaxKind; div: Div; month: string; tables: Table[]; sums: [string, number][]; due: number; problems: Problem[]; last: string; sample: boolean }

const OLD = 'Opening', isPay = (ref: string) => ref.startsWith('TX ')
const inMonth = (s: State, d: Div, m: string) => s.journal.filter(e => e.div === d && e.ref !== OLD && !isPay(e.ref) && monthOfTime(e.at) === m).sort((a, b) => a.at - b.at)
const on = (e: { lines: [string, number][] }, a: string) => e.lines.reduce((n, l) => n + (l[0] === a ? l[1] : 0), 0)
const sum = (s: State, d: Div, m: string, a: string) => inMonth(s, d, m).reduce((n, e) => n + on(e, a), 0)
/* Every month the books know in detail, the newest first. */
export function taxMonths(s: State): string[] {
  const now = s.day.slice(0, 7), all = [...s.journal.filter(e => e.ref !== OLD).map(e => monthOfTime(e.at)), ...s.payruns.filter(p => p.status === 'paid').map(p => p.month), now].sort(), out: string[] = []
  for (let m = now; m >= all[0] && out.length < 24; m = addMonth(m, -1)) out.push(m); return out
}
/* VAT paid above VAT collected is not lost: it lowers the next months. */
export function credit(s: State, d: Div, month: string): number {
  let c = Math.max(0, s.journal.filter(e => e.div === d && e.ref === OLD).reduce((n, e) => n + on(e, '1600') + on(e, '2100'), 0))
  for (const m of taxMonths(s).reverse()) { if (m >= month) break; c = Math.max(0, c + sum(s, d, m, '1600') + sum(s, d, m, '2100')) }
  return c
}
export const vatOf = (s: State, d: Div, m: string) => ({ out: -sum(s, d, m, '2100'), inn: sum(s, d, m, '1600'), before: credit(s, d, m) })

export function report(s: State, kind: TaxKind, div: Div, month: string): Report {
  const tables: Table[] = [], sums: [string, number][] = [], problems: Problem[] = [], firm = s.firms[div], stop = (text: string, x: Partial<Problem> = {}) => problems.push({ text, stop: true, ...x }), say = (text: string) => problems.push({ text, stop: false })
  const day = (t: number) => key(new Date(t)); let due = 0, sample = false
  const tin = (x?: string) => { if (x && sampleTin(x)) sample = true; return x || '' }
  if (month >= s.day.slice(0, 7)) stop('This month is still running. The report can be prepared when it is over.')
  if (!isTin(firm)) stop('The tax number of the company is missing.', { fix: 'firm' }); else tin(firm)

  if (kind === 'vat') {
    const L = inMonth(s, div, month), inv = (ref: string, vat: number) => s.invoices.find(v => v.ref === ref && v.div === div && Math.abs(v.vat) === Math.abs(vat)), sales: Cell[][] = [], buys: Cell[][] = []
    for (const e of L) {
      const o = -on(e, '2100'), i = on(e, '1600')
      if (o) { const v = inv(e.ref, o), who = v?.to || '', c = s.customers.find(x => x.name === who)?.tin || s.quotes.find(x => x.customer === who && x.tin)?.tin, net = v ? Math.sign(o) * v.net : Math.round(o / 0.15); sales.push([day(e.at), v?.id || e.ref, who || 'Daily sales', tin(c), v?.what || e.text, net, o]) }
      if (i) { const p = s.papers.find(x => x.id === e.ref); if (p?.tin && !isTin(p.tno) && !problems.some(x => x.id === p.id)) stop(`The tax number of ${p.party} is missing.`, { fix: 'paper', id: p.id }); buys.push([day(e.at), p?.doc || e.ref, p?.party || 'Customs office', p ? tin(p.tno) : '', p?.what || e.text, p ? Math.sign(i) * p.net : Math.round(i / 0.15), i]) }
    }
    const col = (t: Cell[][], n: number) => t.reduce((a, r) => a + (r[n] as number), 0), { out, inn, before } = vatOf(s, div, month)
    tables.push({ name: 'Sales with VAT', head: ['Date', 'Number', 'Customer', 'Tax number', 'What for', 'Before VAT', 'VAT'], nums: [5, 6], rows: sales }, { name: 'Purchases with VAT', head: ['Date', 'Number', 'Supplier', 'Tax number', 'What for', 'Before VAT', 'VAT'], nums: [5, 6], rows: buys })
    due = out - inn - before
    sums.push(['Sales before VAT', col(sales, 5)], ['VAT on sales', out], ['Purchases before VAT', col(buys, 5)], ['VAT on purchases', inn], ['Brought forward from the month before', before], [due >= 0 ? 'VAT to pay' : 'Carried forward to the next month', Math.abs(due)])
    const wait = s.invoices.filter(v => v.div === div && v.status === 'waiting' && monthOfTime(v.at) === month).length; if (wait) stop(`${num(wait)} invoices of this month are not registered yet.`)
    const free = s.money.filter(m => m.div === 'construction' && div === 'construction' && m.dir === 'in' && !m.own && m.text.startsWith('Buyer payment') && monthOfTime(m.at) === month).reduce((a, m) => a + m.amount, 0); if (free) say(`Br ${num(free)} came from home buyers without VAT. Ask your tax advisor if that is right.`)
  } else if (kind === 'held') {
    const by = new Map<string, { at: number; tax: number }>(); for (const e of inMonth(s, div, month)) { const n = -on(e, '2120'); if (n) { const x = by.get(e.ref); by.set(e.ref, { at: x?.at ?? e.at, tax: (x?.tax || 0) + n }) } }
    const rows: Cell[][] = []
    for (const [ref, x] of by) {
      if (!x.tax) continue; const p = s.papers.find(v => v.id === ref), c = s.certs.find(v => v.id === ref), net = p?.net ?? c?.gross ?? Math.round(x.tax / 0.03), no = p ? p.tno : s.firms[c?.contractor || '']
      if (!isTin(no) && (p ? p.tin : true)) stop(`The tax number of ${p?.party || c?.contractor || ref} is missing.`, { fix: p ? 'paper' : 'firm', id: p?.id || c?.contractor })
      rows.push([day(x.at), p?.party || c?.contractor || ref, tin(no), p?.doc || ref, p ? (p.kind === 'goods' ? 'Goods' : 'Service') : 'Contractor', net, `${Math.round(x.tax / net * 100)}%`, x.tax]); due += x.tax
    }
    tables.push({ name: 'Suppliers', head: ['Date', 'Supplier', 'Tax number', 'Paper number', 'Kind', 'Before VAT', 'Rate', 'Tax held back'], nums: [5, 7], rows })
    sums.push(['Suppliers and papers', rows.length], ['Bought before VAT', rows.reduce((a, r) => a + (r[5] as number), 0)], ['Tax to pay', due])
  } else {
    const run = s.payruns.find(p => p.month === month && p.status === 'paid'), list = (run?.rows || []).filter(r => r.div === div), of = (n: (r: typeof list[0]) => number) => list.reduce((a, r) => a + n(r), 0); if (!run) stop('The salaries of this month are not paid yet.')
    const T = (id: string, name: string) => { const x = s.staff.find(e => e.id === id)?.tin; if (!isTin(x)) stop(`The tax number of ${name} is missing.`, { fix: 'staff', id }); return tin(x) }
    if (kind === 'wages') { due = of(r => r.tax); tables.push({ name: 'Staff', head: ['Name', 'Tax number', 'Work', 'Basic pay', 'Transport', 'Overtime', 'Taxed pay', 'Income tax', 'Paid to staff'], nums: [3, 4, 5, 6, 7, 8], rows: list.map(r => [r.name, T(r.id, r.name), r.job, r.basic - r.absent, r.transport, r.overtime, r.taxable, r.tax, r.net]) }); sums.push(['People', list.length], ['Taxed pay', of(r => r.taxable)], ['Transport, not taxed', of(r => r.transport)], ['Tax to pay', due]) }
    else { due = of(r => r.pension + r.employer); tables.push({ name: 'Staff', head: ['Name', 'Tax number', 'Work', 'Basic pay', 'Staff 7%', 'Company 11%', 'Both'], nums: [3, 4, 5, 6], rows: list.map(r => [r.name, T(r.id, r.name), r.job, r.basic - r.absent, r.pension, r.employer, r.pension + r.employer]) }); sums.push(['People', list.length], ['Pay counted for the pension', of(r => r.basic - r.absent)], ['From the staff, 7%', of(r => r.pension)], ['From the company, 11%', of(r => r.employer)], ['Pension to pay', due]) }
  }
  if (sample) say('Some tax numbers are samples. The report says so until the real ones are written.')
  return { kind, div, month, tables, sums, due, problems, last: lastDay(kind, month), sample }
}
/* If a figure changes after somebody agreed, the mark no longer fits and the report has to be prepared again. */
export const markOf = (r: Report) => fingerprint({ id: `${r.kind} ${r.div} ${r.month}`, type: 'journal', amount: r.due, version: 1, data: [r.tables.map(t => t.rows), r.sums], lines: [] })
export const filingOf = (s: State, k: TaxKind, d: Div, m: string) => s.filings.find(f => f.kind === k && f.div === d && f.month === m)
export type Stage = 'open' | 'ready' | 'agreed' | 'sent'
export const stageOf = (f?: Filing): Stage => (!f ? 'open' : f.sent ? 'sent' : f.ok ? 'agreed' : 'ready')
/* What waits for one person: months that are over and not sent yet. */
export function taxWork(s: State, who: RoleId): { kind: TaxKind; div: Div; month: string; stage: Stage; last: string }[] {
  const d = role(who).div, ds: Div[] = d === 'central' ? ['trading', 'construction', 'fitness'] : [d], out: ReturnType<typeof taxWork> = []
  for (const m of taxMonths(s)) if (m < s.day.slice(0, 7)) for (const k of KINDS_TAX) for (const x of ds) {
    const st = stageOf(filingOf(s, k, x, m)); if (st === 'sent') continue
    if (st === 'open' ? maker(k, x) !== who : checker(k, x) !== who) continue
    if (SALARY.includes(k) && !s.payruns.some(p => p.month === m && p.status === 'paid')) continue
    out.push({ kind: k, div: x, month: m, stage: st, last: lastDay(k, m) })
  }
  return out.sort((a, b) => a.last.localeCompare(b.last))
}
