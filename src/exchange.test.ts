import { expect, test } from 'vitest'
import { act } from './engine'
import { read, rowsOf, statement, write } from './exchange'
import { seed } from './seed'

const NOW = new Date('2026-12-24T10:00:00').getTime(), S = () => seed(NOW)
test('reads quotes, line breaks inside a cell, semicolons and the mark of Excel', () => {
  expect(rowsOf('\ufeffName;Phone\r\n"Abay; ""Big"" Hotel";0911\r\n')).toEqual([['Name', 'Phone'], ['Abay; "Big" Hotel', '0911']])
  expect(rowsOf('a,b\n"one\ntwo",3')).toEqual([['a', 'b'], ['one\ntwo', '3']])
})
test('what we write for Odoo and ERPNext reads back as known, with nothing new', () => {
  const s = S()
  for (const f of ['Odoo', 'ERPNext'] as const) for (const k of ['items', 'customers'] as const) {
    const csv = write(s, k, f).map(r => r.map(x => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n'), got = read(s, k, csv)
    expect(got.missing).toEqual([]); expect(got.rows).toEqual([]); expect(got.known).toBe(k === 'items' ? s.skus.length : s.customers.length)
  }
})
test('a missing column is named and nothing is read', () => {
  expect(read(S(), 'items', 'Item Code,Item Name\nX1,Valve')).toEqual({ rows: [], known: 0, missing: ['Product Category', 'Unit of Measure'] })
})
test('a new item from ERPNext goes through the engine and waits for a price', () => {
  const s = S(), cat = s.skus[0].cat, got = read(s, 'items', `Item Code,Item Name,Item Group,Default Unit of Measure,Safety Stock\nNEW77,Test valve,${cat},${s.skus[0].unit},"1,200"`)
  expect(got.rows).toHaveLength(1); expect(got.rows[0].min).toBe(1200)
  const r: any = act(s, 'stock', { t: 'skuLoad', rows: got.rows } as any, NOW), k = (r.state ?? r.s ?? r).skus.find((x: any) => x.id === 'NEW77')
  expect(k.price).toBe(0); expect(k.min).toBe(1200)
})
test('every statement ends at what the customer owes', () => {
  const s = S(); for (const c of s.customers) { const L = statement(s, c.name); expect(L[L.length - 1].left).toBe(c.balance) }
})
