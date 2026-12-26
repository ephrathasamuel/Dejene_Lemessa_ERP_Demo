import { bossOf, DAY, dayKey, HEAD } from './rules'
import type { Leave, Person, RoleId, State } from './types'

/* Days off, following Labour Proclamation 1156/2019 as public summaries describe it. A lawyer confirms them before real use. */
export interface Kind { name: string; max: number; per: string; work: boolean; note: string }
export const KINDS: Record<string, Kind> = {
  annual: { name: 'Annual leave', max: 0, per: '', work: true, note: '16 working days after the first year, one more for every two further years.' },
  sick: { name: 'Sick leave', max: 180, per: 'in 12 months', work: false, note: 'The first 30 days with full pay, the next 60 with half, the rest without. A doctor paper is needed.' },
  maternity: { name: 'Maternity leave', max: 120, per: 'each time', work: true, note: '120 working days with full pay, 30 before the birth and 90 after.' },
  paternity: { name: 'Paternity leave', max: 3, per: 'each time', work: false, note: 'Three days in a row with full pay.' },
  family: { name: 'Marriage or death in the family', max: 3, per: 'each time', work: true, note: 'Three working days with full pay.' },
  unpaid: { name: 'Leave without pay', max: 5, per: 'each time', work: true, note: 'Up to five days, taken off the pay of the month.' },
}
export const kindName = (k: string) => KINDS[k]?.name || 'Away'
/* Days that are the same every year, and Good Friday of 2027. Holidays that follow the moon are not in this list. */
export const HOLIDAYS = ['2027-01-07', '2027-01-19', '2027-03-02', '2027-04-30', '2027-05-01', '2027-05-05']
export const at = (day: string) => new Date(day + 'T12:00:00').getTime()
export const okDay = (d: any): d is string => typeof d === 'string' && /^20\d\d-\d\d-\d\d$/.test(d) && dayKey(at(d)) === d
export const next = (day: string, n = 1) => dayKey(at(day) + n * DAY)
export const working = (day: string) => new Date(at(day)).getDay() !== 0 && !HOLIDAYS.includes(day)
export function days(from: string, to: string): string[] { const l: string[] = []; for (let d = from; d <= to && l.length < 400; d = next(d)) l.push(d); return l }
export const count = (kind: string, from: string, to: string) => { const l = days(from, to); return KINDS[kind]?.work ? l.filter(working).length : l.length }

export const person = (s: State, id: string) => s.people.find(p => p.id === id)
export const meIn = (s: State, who: RoleId) => s.people.find(p => p.role === who)
/* Somebody without an own account is entered by HR, and the head of the company decides. */
export const decider = (p: Person): RoleId | null => (p.role ? bossOf(p.role) : HEAD[p.div])
export const live = (l: Leave) => l.status === 'waiting' || l.status === 'yes'
export const maySay = (s: State, l: Leave, who: RoleId) => { const p = person(s, l.who), b = p && decider(p); return !!b && l.status === 'waiting' && p!.role !== who && (b === who || s.standin[b] === who) }

/* ---------- What is left ---------- */
export const years = (p: Person, now: number) => { const a = new Date(p.from), b = new Date(now); let y = b.getFullYear() - a.getFullYear(); if (b.getMonth() < a.getMonth() || (b.getMonth() === a.getMonth() && b.getDate() < a.getDate())) y--; return y }
export const earned = (p: Person, now: number) => { const y = years(p, now); return y < 1 ? 0 : 16 + Math.floor((y - 1) / 2) }
export function balance(s: State, p: Person) { const mine = s.leaves.filter(l => l.who === p.id && l.kind === 'annual'), n = (x: string) => mine.filter(l => l.status === x).reduce((a, l) => a + l.days, 0), all = earned(p, s.now), took = p.used + n('yes'), wait = n('waiting'); return { all, took, wait, left: all - took - wait } }
const sickDays = (s: State, id: string) => s.leaves.filter(l => l.who === id && l.kind === 'sick' && l.status === 'yes').flatMap(l => days(l.from, l.to)).sort()
export const sickUsed = (s: State, id: string, to: string) => sickDays(s, id).filter(d => d <= to && d > next(to, -365)).length

/* ---------- What it does to the pay ---------- */
/* Working days without pay up to one day. Half paid sick days count as half. */
export function unpaidDays(s: State, id: string, to: string) {
  const plain = s.leaves.filter(l => l.who === id && l.kind === 'unpaid' && l.status === 'yes').flatMap(l => days(l.from, l.to)).filter(d => d <= to && working(d)).length, S = sickDays(s, id)
  return plain + S.filter(d => d <= to && working(d)).reduce((a, d) => { const n = S.filter(x => x <= d && x > next(d, -365)).length; return a + (n <= 30 ? 0 : n <= 90 ? 0.5 : 1) }, 0)
}
/* What was already taken off in an earlier month is not taken off twice. */
export function offPay(s: State, id: string, month: string, skip?: string) {
  const end = dayKey(new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0, 12).getTime()), had = s.payruns.filter(r => r.status !== 'stopped' && r.id !== skip).reduce((a, r) => a + (r.rows.find(x => x.id === id)?.off || 0), 0)
  return Math.max(0, unpaidDays(s, id, end) - had)
}

/* ---------- Who sees what ---------- */
/* The person, the one who decides and HR see everything. Managers further up see only that somebody is away. */
const above = (p: Person, who: RoleId) => { for (let b = decider(p); b; b = bossOf(b)) if (b === who) return true; return false }
export const full = (s: State, p: Person, who: RoleId) => { const b = decider(p); return p.role === who || who === 'hr' || b === who || (!!b && s.standin[b] === who) }
export function seen(s: State, who: RoleId): Pick<State, 'people' | 'leaves'> {
  const people = s.people.filter(p => full(s, p, who) || above(p, who)), ok = new Map(people.map(p => [p.id, full(s, p, who)]))
  return { people: people.map(p => (ok.get(p.id) ? p : { ...p, used: 0 })), leaves: s.leaves.filter(l => ok.has(l.who) && (ok.get(l.who) || l.status === 'yes')).map(l => (ok.get(l.who) ? l : { ...l, kind: 'away', note: '', answer: undefined })) }
}
export const awayOn = (s: State, day: string) => s.leaves.filter(l => l.status === 'yes' && l.from <= day && l.to >= day)
/* Others of the same manager who are away in the same days. */
export const clashOf = (s: State, l: { who: string; from: string; to: string }) => { const p = person(s, l.who), b = p && decider(p); return s.leaves.filter(x => x.status === 'yes' && x.who !== l.who && x.from <= l.to && x.to >= l.from && person(s, x.who) && decider(person(s, x.who)!) === b) }
