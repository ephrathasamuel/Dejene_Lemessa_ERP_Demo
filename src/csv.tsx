import { Download } from 'lucide-react'
import { t } from './i18n/t'
import { useApp } from './store'

export type Cell = string | number | undefined | null
/* Excel opens this with Amharic letters intact. A text that starts like a formula is made harmless. */
export const toCsv = (rows: Cell[][]) => '\ufeff' + rows.map(r => r.map(c => { if (typeof c === 'number') return String(c); let x = c ?? ''; if (/^[=+\-@\t\r]/.test(x)) x = "'" + x; return /[",\n\r]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x }).join(',')).join('\r\n') + '\r\n'
export const saveCsv = (name: string, day: string, rows: Cell[][]) => save(name, day, rows)
function save(name: string, day: string, rows: Cell[][]) { const a = document.createElement('a'), url = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' })); a.href = url; a.download = `${name}-${day}.csv`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000) }
/* Downloads what the person sees, with whole numbers and no currency words, ready for a sheet. */
export function Csv({ name, head, rows }: { name: string; head: string[]; rows: () => Cell[][] }) {
  const { s, say } = useApp()
  const go = () => {
    const list = rows().map(r => r.map(c => (typeof c === 'string' ? t(c) : c))); save(name, s.day, [head.map(t), ...list]); say(`${list.length} rows downloaded.`)
  }
  return <button type="button" className="btn csv" onClick={go} title="Download as CSV" aria-label="Download as CSV"><Download size={16} />CSV</button>
}

/* For a table that is already on the screen: it reads the rows as shown. Numbers become plain numbers. */
export function CsvTable({ name }: { name: string }) {
  const { s, say } = useApp()
  const go = (e: React.MouseEvent) => {
    const tb = (e.currentTarget as HTMLElement).closest('.card, .sbody')?.querySelector('table'); if (!tb) return
    const text = (c: Element) => { const k = c.cloneNode(true) as HTMLElement; k.querySelectorAll('button:not(.lnk), .menu').forEach(x => x.remove()); k.querySelectorAll('small').forEach(x => x.prepend(', ')); return (k.textContent || c.querySelector('[aria-label]')?.getAttribute('aria-label') || '').trim() }
    save(name, s.day, [...tb.rows].map(r => [...r.cells].map(c => { const x = text(c); return /^-?[\d,]+(\.\d+)?$/.test(x) ? Number(x.replace(/,/g, '')) : x }))); say(`${tb.tBodies[0]?.rows.length ?? tb.rows.length} rows downloaded.`)
  }
  return <button type="button" className="btn csv" onClick={go} title="Download as CSV" aria-label="Download as CSV"><Download size={16} />CSV</button>
}
