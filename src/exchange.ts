import { whOf } from './flow'
import type { State } from './types'

/* Lists that come from another system, or go to one. The column names are the ones Odoo 18 and ERPNext 15 use themselves. */
export type Kind = 'items' | 'prices' | 'customers'
type Cell = string | number
const NAMES: Record<Kind, Record<string, string[]>> = {
  items: { id: ['Internal Reference', 'Item Code', 'Code'], name: ['Name', 'Item Name', 'Item'], cat: ['Product Category', 'Item Group', 'Kind'], unit: ['Unit of Measure', 'Default Unit of Measure', 'Unit'], min: ['Safety Stock', 'Safe level'], kg: ['Weight', 'Weight Per Unit'], vol: ['Volume'] },
  prices: { sku: ['Internal Reference', 'Item Code', 'Code'], price: ['Sales Price', 'Standard Selling Rate', 'Rate', 'Price'] },
  customers: { name: ['Name', 'Customer Name', 'Customer'], phone: ['Phone', 'Mobile', 'Mobile No'], tin: ['Tax ID', 'Tax number'] },
}
export const MUST: Record<Kind, string[]> = { items: ['id', 'name', 'cat', 'unit'], prices: ['sku', 'price'], customers: ['name'] }
export function rowsOf(text: string): string[][] {
  const t = text.replace(/^\ufeff/, ''), first = t.split(/\r?\n/, 1)[0], sep = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0], out: string[][] = []; let row: string[] = [], cell = '', q = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += c } else if (c === '"' && !cell) q = true
    else if (c === sep) { row.push(cell); cell = '' } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cell); out.push(row); row = []; cell = '' } else cell += c
  }
  if (cell || row.length) { row.push(cell); out.push(row) }
  return out.map(r => r.map(x => x.trim().replace(/^'(?=[=+\-@])/, ''))).filter(r => r.some(Boolean))
}
const amount = (x: string) => { const v = x.replace(/[\s,]/g, ''); return v === '' ? 0 : Number(v) }
/* Reads the file and says what is new, what is known already and which column is missing. Nothing is written here. */
export function read(s: State, kind: Kind, text: string): { rows: Record<string, any>[]; known: number; missing: string[] } {
  const [head = [], ...body] = rowsOf(text), at: Record<string, number> = {}
  for (const [k, names] of Object.entries(NAMES[kind])) { const i = names.map(n => head.findIndex(h => h.toLowerCase() === n.toLowerCase())).find(x => x >= 0); if (i !== undefined) at[k] = i }
  const missing = MUST[kind].filter(k => !(k in at)).map(k => NAMES[kind][k][0]); if (missing.length) return { rows: [], known: 0, missing }
  const all = body.map(r => Object.fromEntries(Object.entries(at).map(([k, i]) => [k, ['min', 'kg', 'vol'].includes(k) ? amount(r[i] || '') : k === 'price' ? Math.round(amount(r[i] || '')) : r[i] || ''])) as Record<string, any>)
  const old = (r: Record<string, any>) => kind === 'items' ? s.skus.some(k => k.id.toUpperCase() === String(r.id).toUpperCase()) : kind === 'customers' ? s.customers.some(c => c.name.toLowerCase() === String(r.name).toLowerCase()) : s.skus.some(k => k.id === r.sku && k.price === r.price)
  const rows = all.filter(r => !old(r)); return { rows, known: all.length - rows.length, missing }
}
export type Form = 'Odoo' | 'ERPNext'
export function write(s: State, kind: 'items' | 'customers', f: Form): Cell[][] {
  if (kind === 'customers') return f === 'Odoo' ? [['Name', 'Phone', 'Tax ID'], ...s.customers.map(c => [c.name, c.phone || '', c.tin || ''])] : [['Customer Name', 'Customer Type', 'Customer Group', 'Mobile No', 'Tax ID'], ...s.customers.map(c => [c.name, 'Company', c.group || 'Retail', c.phone || '', c.tin || ''])]
  return f === 'Odoo' ? [['Internal Reference', 'Name', 'Sales Price', 'Cost', 'Product Category', 'Unit of Measure', 'Weight', 'Volume'], ...s.skus.map(k => [k.id, k.name, k.price, k.cost, k.cat, k.unit, whOf(s, k.id).kg, k.vol])]
    : [['Item Code', 'Item Name', 'Item Group', 'Default Unit of Measure', 'Standard Selling Rate', 'Valuation Rate', 'Safety Stock', 'Weight Per Unit'], ...s.skus.map(k => [k.id, k.name, k.cat, k.unit, k.price, k.cost, k.min, whOf(s, k.id).kg])]
}

/* What one customer bought and paid, line by line, from the records. The first line carries what is older than these papers. */
export interface Line { at: number; ref: string; text: string; owe: number; paid: number; left: number }
export function statement(s: State, name: string): Line[] {
  const c = s.customers.find(x => x.name === name), L: Omit<Line, 'left'>[] = []; if (!c) return []
  for (const x of s.sales) if (x.customer === name && ['Credit', 'Cheque'].includes(x.method) && (x.status === 'done' || x.status === 'returned') && s.journal.some(e => e.ref === x.id)) L.push({ at: x.at, ref: x.id, text: 'Counter sale', owe: x.total, paid: 0 })
  for (const e of s.journal) if (e.div === 'trading') {
    const n = e.lines.filter(l => l[0] === '1100').reduce((a, l) => a + l[1], 0); if (!n) continue
    const t = s.trips.find(x => x.id === e.ref), b = s.backs.find(x => x.id === e.ref)
    if (t && n > 0 && s.orders.find(o => o.id === t.order)?.customer === name) L.push({ at: e.at, ref: t.order, text: `Delivery ${t.id}`, owe: n, paid: 0 })
    else if (b?.customer === name) L.push({ at: e.at, ref: b.id, text: 'Credit note, goods came back', owe: 0, paid: -n })
    else if (e.text === `Paid by ${name}` || s.cheques.some(q => q.id === e.ref && q.customer === name)) L.push({ at: e.at, ref: e.ref, text: 'Payment', owe: 0, paid: -n })
    else if (n < 0 && s.sales.some(x => x.id === e.ref && x.customer === name)) L.push({ at: e.at, ref: e.ref, text: 'Credit note, goods came back', owe: 0, paid: -n })
  }
  L.sort((a, b) => a.at - b.at); let left = c.balance - L.reduce((a, x) => a + x.owe - x.paid, 0); const first = left
  return [{ at: Math.min(s.now, ...L.map(x => x.at)), ref: '', text: 'Balance brought in', owe: first, paid: 0, left: first }, ...L.map(x => ({ ...x, left: (left += x.owe - x.paid) }))]
}
