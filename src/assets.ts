import { BOOK, HEAD, keepsBooks, mayPay } from './rules'
import type { Asset, Div, RoleId, State } from './types'

/* Things that stay for years: trucks, machines, gym equipment, computers. Each has its own label, place, and value in the books.
   The number of months is a sample. The tax office has its own rates, which the accountant confirms. */
export const KINDS: Record<string, [string, number]> = { vehicle: ['Vehicles', 120], machine: ['Machines', 96], gym: ['Gym and spa equipment', 84], fit: ['Showroom and interior', 120], office: ['Computers and office', 48] }
export const monthOf = (t: number) => { const d = new Date(t); return d.getFullYear() * 12 + d.getMonth() }
/* The same amount every month, from the month after it was bought, until nothing is left. */
export const monthly = (a: Asset) => Math.round(a.cost / a.life)
export const worth = (a: Asset) => a.cost - a.worn
export const here = (a: Asset) => a.status !== 'out'
export const wearNow = (a: Asset, now: number) => (here(a) && monthOf(a.bought) < monthOf(now) ? Math.min(monthly(a), worth(a)) : 0)
export const ofDiv = (s: State, d: Div) => s.assets.filter(a => a.div === d)
export const ranFor = (s: State, d: Div, month = s.day.slice(0, 7)) => s.deps.find(x => x.div === d && x.month === month)
/* Bills for equipment that are in the books but have no label yet. */
export const unlabelled = (s: State, d?: Div) => s.papers.filter(p => p.acc === '1500' && (p.status === 'posted' || p.status === 'paid') && (!d || p.div === d) && !s.assets.some(a => a.bill === p.id))
export const ready = (p: State['papers'][0]) => p.status === 'paid' || mayPay(p)
export const SEEN = 180 // days: everything is looked at twice a year
export const unseen = (s: State, d: Div) => ofDiv(s, d).filter(a => here(a) && s.now - (a.seen || 0) > SEEN * 864e5)
export const gear = (who: RoleId, d: string) => keepsBooks(who, d) || HEAD[d] === who
export const typist = (who: RoleId, d: string) => BOOK[d] === who
