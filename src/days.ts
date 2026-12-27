import type { Div, State } from './types'
import { DAY, dayKey, monthMoney } from './rules'
import { addMonth } from './tax'

/* The data goes on from one day to the next. A new day clears only what belongs to one day, and nothing is thrown away before four months. */
export const KEEP_MONTHS = 3
const DIVS: Div[] = ['trading', 'construction', 'fitness']
const noon = (day: string) => new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8)), 12).getTime()

export function roll(s: State, day: string): State {
  if (day <= s.day) return s
  const days = Math.round((noon(day) - noon(s.day)) / DAY), was = s.day.slice(0, 7), now = day.slice(0, 7)
  /* The finished months move to the monthly totals. A month nobody worked in stays at zero. */
  if (now !== was) {
    const full = Object.fromEntries(DIVS.map(d => [d, monthMoney(s, d)])) as Record<Div, number>
    for (let m = was; m < now; m = addMonth(m, 1)) for (const d of DIVS) s.history[d] = [...s.history[d], m === was ? full[d] : 0].slice(-5)
    if (s.payruns.some(p => p.month === was && p.status === 'paid')) for (const e of s.staff) { e.absent = 0; e.overtime = 0 }
  }
  for (const c of s.classes) { const x = new Date(c.start); x.setDate(x.getDate() + days); c.start = x.getTime(); c.booked = Math.max(0, c.booked - c.names.length); c.names = []; delete c.came }
  s.marks = {}; s.sheet = null; s.safety = []
  s.plan = s.plan.filter(p => p.result !== 'done').map(p => ({ team: p.team, work: p.work, place: p.place }))
  for (const c of s.customers) if (c.balance > 0 && c.late > 0) c.late += days
  s.day = day
  if (now !== was) trim(s, addMonth(now, -KEEP_MONTHS))
  return s
}

/* Older than the kept months: the books and the money keep their totals in one opening line, finished papers leave. */
export function trim(s: State, from: string) {
  const old = (t: number) => dayKey(t).slice(0, 7) < from, at = new Date(Number(from.slice(0, 4)), Number(from.slice(5)) - 1, 1).getTime() - 1
  for (const d of DIVS) {
    const gone = s.journal.filter(e => e.div === d && (old(e.at) || e.ref === 'Opening')); if (gone.length < 2) continue
    const b: Record<string, number> = {}; for (const e of gone) for (const [a, n] of e.lines) b[a] = (b[a] || 0) + n
    s.journal = s.journal.filter(e => !gone.includes(e)); s.journal.push({ id: gone[gone.length - 1].id, at, div: d, ref: 'Opening', text: 'Balances brought in', lines: Object.entries(b).filter(x => x[1]) })
  }
  for (const m of s.money) if (old(m.at) && m.ref !== 'opening') s.cash[m.div] += m.dir === 'in' ? m.amount : -m.amount
  s.money = s.money.filter(m => !old(m.at)); s.log = s.log.filter(x => !old(x.at)); s.checkins = s.checkins.filter(x => !old(x.at)); s.card = s.card.filter(x => !old(x.at) || x.doc === 'Opening'); s.rounds = s.rounds.filter(x => !old(x.at))
  s.sales = s.sales.filter(x => !old(x.at) || x.status === 'waiting'); s.invoices = s.invoices.filter(x => !old(x.at) || x.status === 'waiting'); s.feed = s.feed.filter(x => !old(x.at) || x.status === 'open')
  s.closes = s.closes.filter(x => x.day.slice(0, 7) >= from); s.slips = s.slips.filter(x => !old(x.at) || !x.filed); s.drops = s.drops.filter(x => !old(x.at) || x.status === 'sent'); s.papers = s.papers.filter(x => !old(x.at) || x.status !== 'paid')
  s.bookings = s.bookings.filter(x => !old(x.start)); s.files = s.files.filter(x => !old(x.at)); s.faults = s.faults.filter(x => !old(x.at) || !x.fixed); s.calls = s.calls.filter(x => !old(x.at))
}
