import { Pdf } from './pdf'
import { xlsx, type Row } from './xlsx'
import { lastDay, sampleTin, TAX, type Report } from './tax'
import type { Filing, State } from './types'
import { DIV, num, role } from './rules'
import { t } from './i18n/t'

const LEGAL = { trading: 'Dejene Lemessa Trading PLC', construction: 'Golden Palace Real Estate', fitness: 'No.1 Fitness and Spa' }
export const firmName = (d: Report['div']) => LEGAL[d]
export const longMonth = (m: string) => new Date(m + '-15T12:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
/* The two Ethiopian months the period touches, because the tax office writes Ethiopian dates. */
export function ethiopian(day: string, am: boolean) { try { return new Intl.DateTimeFormat((am ? 'am' : 'en') + '-u-ca-ethiopic-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }).formatToParts(new Date(day + 'T12:00')).filter(p => ['day', 'month', 'year'].includes(p.type)).sort((a, b) => ['day', 'month', 'year'].indexOf(a.type) - ['day', 'month', 'year'].indexOf(b.type)).map(p => p.value).join(' ') } catch { return '' } }
export const dayLong = (x: string) => { const d = new Date(x.length > 10 ? x : x + 'T12:00'); return `${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'short' })} ${d.getFullYear()}` }
export const end = (m: string) => { const d = new Date(Number(m.slice(0, 4)), Number(m.slice(5)), 0); return `${m}-${String(d.getDate()).padStart(2, '0')}` }
const stamp = (n: number) => { const d = new Date(n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

export function facts(s: State, r: Report, f: Filing | undefined, am: boolean): { head: [string, string][]; state: string; marks: string[] } {
  const state = f?.sent ? 'Sent' : f?.ok ? 'Agreed, ready to send' : f && !f.back ? 'Prepared, not agreed yet' : 'Draft, not agreed yet'
  return {
    state, marks: r.sample ? ['Sample data. Not for the tax office.'] : [],
    head: [['Company', t(firmName(r.div))], ['Tax number', s.firms[r.div] ? s.firms[r.div] + (sampleTin(s.firms[r.div]) ? ` (${t('sample')})` : '') : t('missing')], ['Goes to', t(TAX[r.kind].to)], ['Month', `${t(longMonth(r.month))}, ${ethiopian(r.month + '-01', am)} ${t('to')} ${ethiopian(end(r.month), am)}`], ['Last day', `${t(dayLong(lastDay(r.kind, r.month)))}, ${ethiopian(lastDay(r.kind, r.month), am)}`], ['State', t(state)],
      ...(f?.sent ? [['Number of the tax office', f.sent.ref] as [string, string]] : [])],
  }
}
export const fileName = (r: Report) => `${{ vat: 'VAT', held: 'Withholding', wages: 'Income-tax', pension: 'Pension' }[r.kind]}-${DIV[r.div].short}-${r.month}`

export async function taxPdf(s: State, r: Report, f: Filing | undefined, am: boolean): Promise<Blob> {
  const wide = r.tables[0].head.length > 7, p = await Pdf.open(wide), L = 40, R = p.w - 40, info = facts(s, r, f, am), title = t(TAX[r.kind].name); let y = 0
  const room = (n: number) => { if (y + n > p.h - 44) { p.page(); y = 44; return true } return false }
  p.page(); y = 58; p.text(L, y, title, 18, { bold: true }); p.text(R, y, t(info.state), 9, { bold: true, right: true }); y += 16; p.text(L, y, t(TAX[r.kind].about), 9, { grey: true }); if (info.marks[0]) p.text(R, y, t(info.marks[0]), 9, { right: true, grey: true }); y += 14; p.line(L, y, R, true); y += 6
  for (const [a, b] of info.head) { y += 13; p.text(L, y, t(a), 9, { grey: true }); p.text(L + 150, y, b, 9) }
  y += 18; const h = r.sums.length * 16 + 12; p.fill(L, y, R - L, h); y += 4
  r.sums.forEach(([a, n], i) => { y += 16; const last = i === r.sums.length - 1; p.text(L + 10, y - 3, t(a), last ? 10.5 : 9.5, { bold: last }); p.text(R - 10, y - 3, num(n), last ? 10.5 : 9.5, { right: true, bold: last }) }); y += 8
  for (const T of r.tables) {
    y += 26; if (y + 60 > p.h - 44) { p.page(); y = 58 } p.text(L, y, `${t(T.name)}, ${num(T.rows.length)}`, 12, { bold: true }); y += 8
    /* Every column gets the room it needs. What is too long goes on a second line. */
    const cells = T.rows.map(q => q.map((c, i) => (typeof c === 'number' ? num(c) : i === 0 && /^\d{4}-/.test(c) ? t(dayLong(c)) : t(c)))), size = 7.8, need = T.head.map((x, i) => Math.max(...t(x).split(' ').map(w => p.width(w, size, true)), ...cells.map(q => p.width(q[i], size)), T.nums.includes(i) ? p.width(num(T.rows.reduce((a, q) => a + (q[i] as number), 0)), size, true) : 0) + 10), total = R - L
    const text = T.head.map((_, i) => !T.nums.includes(i) && i > 0), over = need.reduce((a, b) => a + b, 0) - total, soft = need.reduce((a, b, i) => a + (text[i] ? b : 0), 0), wd = need.map((n, i) => (over > 0 && text[i] ? Math.max(38, n - over * n / soft) : n)), spare = total - wd.reduce((a, b) => a + b, 0); if (spare > 0) wd.forEach((_, i) => { if (text[i]) wd[i] += spare * need[i] / (soft || 1) })
    const xs = wd.map((_, i) => L + wd.slice(0, i).reduce((a, b) => a + b, 0)), put = (row: string[], bold = false) => { const w = row.map((c, i) => p.wrap(c, size, wd[i] - 6, 3, bold)), n = Math.max(1, ...w.map(x => x.length)); w.forEach((ls, i) => ls.forEach((x, k) => (T.nums.includes(i) ? p.text(xs[i] + wd[i] - 2, y + 11 + k * 10, x, size, { bold, right: true }) : p.text(xs[i], y + 11 + k * 10, x, size, { bold })))); y += n * 10 + 6 }
    const head = () => { put(T.head.map(t), true); p.line(L, y, R, true); y += 1 }; head()
    for (const c of cells) { const n = Math.max(...c.map((x, i) => p.wrap(x, size, wd[i] - 6).length)); if (room(n * 10 + 6)) head(); put(c); p.line(L, y, R) }
    if (!T.rows.length) { y += 14; p.text(L, y, t('Nothing in this month.'), 9, { grey: true }) }
    else { if (room(20)) head(); put(T.head.map((_, i) => (i === 0 ? t('Total') : T.nums.includes(i) ? num(T.rows.reduce((a, q) => a + (q[i] as number), 0)) : '')), true) }
  }
  if (y + 96 > p.h - 44) { p.page(); y = 44 } y += 44
  const sign = [['Prepared by', f?.by, f?.at], ['Agreed by', f?.ok?.by, f?.ok?.at]] as const, half = (R - L) / 2
  sign.forEach(([a, who, when], i) => { const x = L + i * half; p.text(x, y, t(a), 8.5, { grey: true }); p.text(x, y + 14, who ? `${role(who).person}, ${t(role(who).title)}` : '', 9, { bold: true }); if (when) p.text(x, y + 27, t(dayLong(stamp(when))), 8.5); p.line(x, y + 46, x + half - 24, true); p.text(x, y + 57, t('Signature and stamp'), 7.5, { grey: true }) })
  return p.done(`${title}, ${firmName(r.div)}, ${longMonth(r.month)}`, (n, of) => `${t(firmName(r.div))}   ${title}   ${t(longMonth(r.month))}   ${n} / ${of}${info.marks[0] ? '   ' + t(info.marks[0]) : ''}`)
}
export function taxSheet(s: State, r: Report, f: Filing | undefined, am: boolean): Uint8Array {
  const info = facts(s, r, f, am), top: Row[] = [[t(TAX[r.kind].name)], ...info.marks.map(m => [t(m)] as Row), [], ...info.head.map(([a, b]) => [t(a), b] as Row), [], ...r.sums.map(([a, n]) => [t(a), n] as Row), [], [t('Prepared by'), f ? `${role(f.by).person}, ${stamp(f.at)}` : ''], [t('Agreed by'), f?.ok ? `${role(f.ok.by).person}, ${stamp(f.ok.at)}` : '']]
  return xlsx([{ name: t('Summary'), rows: top, bold: [0, top.length - 4], wide: [38, 58] }, ...r.tables.map(T => {
    const rows = T.rows.map(q => q.map(c => (typeof c === 'number' ? c : t(c)))), sum = T.head.map((_, i) => (i === 0 ? t('Total') : T.nums.includes(i) ? T.rows.reduce((a, q) => a + (q[i] as number), 0) : ''))
    return { name: t(T.name), rows: [T.head.map(t), ...rows, ...(rows.length ? [sum] : [])] as Row[], bold: [0, rows.length + 1], hold: 1, wide: T.head.map((h, i) => Math.min(42, Math.max(t(h).length, ...rows.map(q => String(q[i]).length)) + 4)) }
  })])
}
