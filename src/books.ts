import type { Div, Entry, Invoice, PayRow, Staff, State } from './types'
import { here, ofDiv, unlabelled, worth } from './assets'
import { advances } from './flow'
import { offPay } from './leave'
import { wearYear } from './seed-parts'
import { addMonth } from './tax'
import { cashOf, monthMoney, deferred, fingerprint, goods, icBalance, landed, unitPaid, VAT } from './rules'

/* ---------- Accounts ---------- */
export type Group = 'asset' | 'debt' | 'owner' | 'income' | 'cost'
export const ACC: Record<string, [string, Group]> = {
  1000: ['Cash in hand', 'asset'], 1010: ['Bank and Telebirr', 'asset'], 1100: ['Customers owe us', 'asset'], 1200: ['Goods in stock', 'asset'], 1210: ['Goods on the way from suppliers', 'asset'],
  1300: ['Building under construction', 'asset'], 1310: ['Advances to contractors', 'asset'], 1400: ['Owed by our own companies', 'asset'], 1500: ['Equipment and vehicles', 'asset'], 1510: ['Wear of equipment so far', 'asset'], 1600: ['VAT paid on purchases', 'asset'], 1610: ['Withholding tax paid at customs', 'asset'],
  2000: ['Suppliers', 'debt'], 2100: ['VAT collected', 'debt'], 2110: ['Payroll tax and pension to pay', 'debt'], 2120: ['Tax held back from suppliers', 'debt'], 2200: ['Buyer payments held', 'debt'], 2210: ['Memberships paid in advance', 'debt'], 2220: ['Customers paid before delivery', 'debt'], 2300: ['Held back from contractors', 'debt'], 2400: ['Owed to our own companies', 'debt'],
  3000: ["Owners' capital", 'owner'],
  4000: ['Sales', 'income'], 4010: ['Sales to our own companies', 'income'], 4100: ['Membership income', 'income'], 4110: ['Spa income', 'income'], 4200: ['Kept from cancelled homes', 'income'], 4300: ['Gain or loss on sold equipment', 'income'],
  5000: ['Cost of goods sold', 'cost'], 5010: ['Broken goods and cost differences', 'cost'], 5100: ['Salaries and employer pension', 'cost'], 5200: ['Rent, power and office costs', 'cost'], 5210: ['Transport and fuel', 'cost'], 5220: ['Repairs and cleaning', 'cost'], 5230: ['Advertising', 'cost'], 5300: ['Wear of equipment', 'cost'],
}
/* These follow daily work, so nobody can write to them by hand. */
export const LOCKED = ['1100', '1200', '1210', '1300', '1400', '1500', '1510', '2110', '2200', '2210', '2220', '2400', '4300', '5300']

export function post(s: State, div: Div, ref: string, text: string, lines: [number | string, number][]) {
  const l = lines.map(([a, n]) => [String(a), Math.round(n)] as [string, number]).filter(x => x[1] !== 0)
  const off = l.reduce((a, x) => a + x[1], 0)
  if (off) throw new Error(`The entry for ${ref} does not balance.`)
  if (l.length) s.journal.unshift({ id: 'JE ' + ++s.seq, at: s.now, div, ref, text, lines: l })
}
export function balances(s: State, div: Div) { const b: Record<string, number> = {}; for (const e of s.journal) if (e.div === div) for (const [a, n] of e.lines) b[a] = (b[a] || 0) + n; return b }
export const bal = (s: State, div: Div, acc: string) => balances(s, div)[acc] || 0
export const splitVat = (total: number) => { const net = Math.round(total / (1 + VAT)); return { net, vat: total - net } }

/* What must be removed when the companies are shown as one group. */
export function eliminations(s: State): Record<string, number> {
  const sales = s.interco.reduce((a, x) => a + x.sold - x.credit, 0), cost = s.interco.reduce((a, x) => a + x.cost, 0), open = icBalance(s)
  return { 1400: -open, 2400: open, 4010: sales, 5000: -cost, 1300: -(sales - cost) }
}
export interface Check { name: string; books: number; work: number }
export function checks(s: State): Check[] {
  const T = balances(s, 'trading'), C = balances(s, 'construction'), F = balances(s, 'fitness'), cash = (b: Record<string, number>) => (b[1000] || 0) + (b[1010] || 0)
  return [
    { name: 'Money, Trading', books: cash(T), work: cashOf(s, 'trading') }, { name: 'Money, Construction', books: cash(C), work: cashOf(s, 'construction') }, { name: 'Money, Fitness', books: cash(F), work: cashOf(s, 'fitness') },
    { name: 'Goods in stock', books: T[1200] || 0, work: goods(s) }, { name: 'Customers owe us', books: T[1100] || 0, work: s.customers.reduce((a, c) => a + c.balance, 0) },
    { name: 'Customers paid before delivery', books: -(T[2220] || 0), work: advances(s) },
    { name: 'Building cost', books: C[1300] || 0, work: s.boq.reduce((a, b) => a + b.actual, 0) }, { name: 'Buyer payments held', books: -(C[2200] || 0), work: s.units.reduce((a, u) => a + unitPaid(u), 0) },
    { name: 'Equipment after wear', books: [T, C, F].reduce((a, b) => a + (b[1500] || 0) + (b[1510] || 0), 0), work: s.assets.filter(here).reduce((a, x) => a + worth(x), 0) + unlabelled(s).reduce((a, p) => a + p.net, 0) },
    { name: 'Owed between our companies', books: T[1400] || 0, work: icBalance(s) }, { name: 'The same debt in Construction', books: -(C[2400] || 0), work: s.interco.reduce((a, x) => a + x.bought - x.paid, 0) },
  ]
}
/* Revenue and profit of this year from the books. The tax is an estimate: 30% of each company's own profit, and a loss in one company does not lower the tax of another. */
export const PROFIT_TAX = 0.3
export interface Result { income: number; before: number; tax: number; net: number }
export function results(s: State): Record<Div | 'group', Result> {
  const of = (b: Record<string, number>, g: Group) => Object.entries(b).reduce((a, [k, n]) => a + (ACC[k][1] === g ? n : 0), 0), one = (b: Record<string, number>) => { const income = -of(b, 'income'), before = income - of(b, 'cost'), tax = Math.max(0, Math.round(before * PROFIT_TAX)); return { income, before, tax, net: before - tax } }
  const t = one(balances(s, 'trading')), c = one(balances(s, 'construction')), f = one(balances(s, 'fitness')), e = one(eliminations(s)), sum = (k: 'income' | 'before') => t[k] + c[k] + f[k] + e[k], tax = t.tax + c.tax + f.tax
  return { trading: t, construction: c, fitness: f, group: { income: sum('income'), before: sum('before'), tax, net: sum('before') - tax } }
}
/* Membership money becomes income day by day. */
export const earnedNow = (s: State) => Math.round(-bal(s, 'fitness', '2210') - deferred(s))

/* ---------- Shipment money ---------- */
export function shipPay(s: State, h: State['ships'][0], customs: boolean) {
  const c = landed(s, h), abroad = Math.round(c.goods + c.freight + c.ins), here = Math.round(c.duty + c.surtax + c.local)
  return customs ? { stock: here, vat: Math.round(c.vat), wht: Math.round(c.wht), total: here + Math.round(c.vat) + Math.round(c.wht) } : { stock: abroad, vat: 0, wht: 0, total: abroad }
}

/* ---------- Payroll ---------- */
/* Monthly bands in the income tax change of 2025 (Proclamation 1395/2025), seen in published tax summaries. */
export const BANDS: [number, number][] = [[2000, 0], [4000, 0.15], [7000, 0.2], [10000, 0.25], [14000, 0.3], [Infinity, 0.35]]
export function incomeTax(x: number) { let t = 0, from = 0; for (const [to, r] of BANDS) { if (x > from) t += (Math.min(x, to) - from) * r; from = to } return Math.round(t) }
export function payRow(e: Staff): PayRow {
  const overtime = Math.round(e.basic / 208 * 1.5 * e.overtime), absent = Math.round(e.basic / 26 * e.absent), taxable = Math.max(0, e.basic - absent + overtime), tax = incomeTax(taxable), base = Math.max(0, e.basic - absent), pension = Math.round(base * 0.07)
  return { id: e.id, name: e.name, job: e.job, div: e.div, basic: e.basic, transport: e.transport, overtime, absent, taxable, tax, pension, employer: Math.round(base * 0.11), net: taxable + e.transport - tax - pension }
}
/* In the first ten days HR can still prepare the month before, when it was forgotten. */
export function payMonth(s: State) { const now = s.day.slice(0, 7), last = addMonth(now, -1); return Number(s.day.slice(8)) <= 10 && s.payruns.length && !s.payruns.some(p => p.month === last && p.status === 'paid') ? last : now }
/* Days without pay from the leave list are added to the absence that HR writes down. */
export const payStaff = (s: State, month: string, skip?: string): PayRow[] => s.staff.map(e => { const off = Math.min(26 - e.absent, offPay(s, e.id, month, skip)); return off > 0 ? { ...payRow({ ...e, absent: e.absent + off }), off } : payRow(e) })
export const paySum = (rows: PayRow[]) => rows.reduce((a, r) => ({ gross: a.gross + r.taxable + r.transport, tax: a.tax + r.tax, pension: a.pension + r.pension, employer: a.employer + r.employer, net: a.net + r.net }), { gross: 0, tax: 0, pension: 0, employer: 0, net: 0 })

/* ---------- Invoices ---------- */
/* Test registration. The real number and QR code come from the Ministry of Revenues. */
export const testReg = (v: Invoice) => 'TEST ' + fingerprint({ id: v.id, type: 'journal', amount: v.total, version: 1, data: v.ref, lines: [] })
export function invoice(s: State, div: Div, kind: Invoice['kind'], to: string, what: string, total: number, vat: number, ref: string, against?: string) {
  const v: Invoice = { id: `${kind === 'credit' ? 'CN' : kind === 'receipt' ? 'RC' : 'INV'} ${++s.seq}`, div, at: s.now, kind, to, what, net: total - vat, vat, total, ref, status: 'waiting', against }
  if (s.invoiceLine) { v.status = 'registered'; v.reg = testReg(v) }
  s.invoices.unshift(v); return v
}

/* ---------- Opening balances ---------- */
export function opening(s: State) {
  const at = Math.min(s.now, ...s.journal.map(e => e.at)) - 60e3, entry = (div: Div, l: [string, number][]) => {
    /* What the past days already wrote is taken out, so the books end at the same figures. */
    const b: Record<string, number> = {}; for (const [a, n] of l) b[a] = (b[a] || 0) + Math.round(n); for (const e of s.journal) if (e.div === div && e.ref !== 'Opening') for (const [a, n] of e.lines) b[a] = (b[a] || 0) - n
    const x = Object.entries(b); x.push(['3000', -x.reduce((a, b) => a + b[1], 0)]); s.journal.push({ id: 'JE ' + ++s.seq, at, div, ref: 'Opening', text: 'Balances brought in', lines: x.filter(z => z[1]) } as Entry)
  }
  const gearOf = (d: Div): [string, number][] => [['1500', ofDiv(s, d).reduce((a, x) => a + x.cost, 0)], ['1510', -ofDiv(s, d).reduce((a, x) => a + x.worn, 0)], ['5300', wearYear(s, d)]]
  const sum = (d: Div) => s.history[d].reduce((a, b) => a + b, 0) + monthMoney(s, d)
  const sales = sum('trading') / 1.15, gym = sum('fitness') / 1.15, X = s.interco.reduce((a, x) => a + x.sold - x.credit, 0), Xc = s.interco.reduce((a, x) => a + x.cost, 0), boq = s.boq.reduce((a, b) => a + b.actual, 0)
  const done = (d: Div, a: string) => s.journal.reduce((n, e) => n + (e.div === d ? e.lines.reduce((x, l) => x + (l[0] === a ? l[1] : 0), 0) : 0), 0) // taxes only of the days that are written here, older ones are settled
  entry('trading', [['1000', 420_000], ['1010', cashOf(s, 'trading') - 420_000], ['1100', s.customers.reduce((a, c) => a + c.balance, 0)], ['1200', goods(s)], ['1210', s.ships.reduce((a, h) => a + h.booked, 0)], ['1400', X], ...gearOf('trading'), ['1600', done('trading', '1600')], ['1610', 940_000], ['2220', -advances(s)], ['2000', -9_400_000], ['2100', done('trading', '2100')], ['2110', done('trading', '2110')], ['2120', done('trading', '2120')], ['4000', -sales], ['4010', -X], ['5000', sales * 0.74 + Xc], ['5010', 612_000], ['5100', 5_850_000], ['5200', 11_300_000]])
  entry('construction', [['1000', s.float], ['1010', cashOf(s, 'construction') - s.float], ['1300', boq], ['1310', 48_500_000], ...gearOf('construction'), ['1600', done('construction', '1600')], ['2110', done('construction', '2110')], ['2120', done('construction', '2120')], ['2000', -31_200_000], ['2200', -s.units.reduce((a, u) => a + unitPaid(u), 0)], ['2300', -21_700_000], ['2400', -X], ['5100', 4_120_000], ['5200', 2_480_000]])
  entry('fitness', [['1000', 64_000], ['1010', cashOf(s, 'fitness') - 64_000], ...gearOf('fitness'), ['1600', done('fitness', '1600')], ['2000', -610_000], ['2100', done('fitness', '2100')], ['2110', done('fitness', '2110')], ['2120', done('fitness', '2120')], ['2210', -deferred(s)], ['4100', -gym * 0.76], ['4110', -gym * 0.24], ['5100', 3_340_000], ['5200', 4_950_000]])
}
