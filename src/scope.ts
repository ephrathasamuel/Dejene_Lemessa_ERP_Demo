import { pagesOf } from './control'
import { role, TILLS } from './rules'
import { mayFile } from './files'
import { SALARY } from './tax'
import { seen } from './leave'
import type { Div, RoleId, State } from './types'
import { LEAD } from './web'

/* What leaves the server for one person: the own company only, and the books only for people who work with them. Central management sees the group. */
const BOOKS = ['/head', '/fin', '/desk', '/entry', '/accounts', '/bank']
export function scope(s: State, who: RoleId): State {
  const me = role(who), P = pagesOf(s, who), see = (p: string) => P.includes(p), d = me.div
  s = { ...s, ...seen(s, who), leads: s.leads.filter(l => LEAD[l.kind].see.includes(who)), crew: see('/attendance') ? s.crew : ['central', 'construction'].includes(d) ? s.crew.map(w => ({ ...w, rate: 0 })) : [], checkups: see('/coach') ? s.checkups : [] }
  if (!(see('/payroll') || who === 'finance' || Object.values(s.standin).includes(who))) s = { ...s, staff: [], payruns: s.payruns.map(p => ({ ...p, rows: [] })), reqs: s.reqs.filter(r => r.type !== 'payroll'), filings: s.filings.filter(f => !SALARY.includes(f.kind)) }
  s = { ...s, files: s.files.filter(f => mayFile(s, who, f.ref)), assets: see('/assets') ? s.assets : [], deps: see('/assets') ? s.deps : [] }
  if (d === 'central') return s
  const own = <T extends { div: string }>(l: T[]) => l.filter(x => x.div === d), trade = d === 'trading', build = d === 'construction', gym = d === 'fitness', books = BOOKS.some(see), none = { trading: 0, construction: 0, fitness: 0 }, till = (x: { loc: string }) => (TILLS[x.loc]?.div ?? 'trading') === d
  return { ...s, reqs: s.reqs.filter(r => r.div === d || r.by === who || r.steps.some(x => x.role === who)), money: own(s.money), journal: books ? own(s.journal) : [], feed: books ? own(s.feed) : [], papers: own(s.papers), invoices: own(s.invoices), assets: own(s.assets), deps: own(s.deps), filings: own(s.filings), firms: books || build ? s.firms : {}, calls: own(s.calls), buys: own(s.buys),
    log: s.log.filter(x => role(x.role).div === d), receipts: build ? s.receipts : [], backs: trade ? s.backs : [], tasks: s.tasks.filter(t => t.to === who || t.from === who || role(t.to).div === d), closes: s.closes.filter(till), slips: s.slips.filter(till), drops: s.drops.filter(till),
    cash: { ...none, [d]: s.cash[d as Div] }, history: { ...{ trading: [], construction: [], fitness: [] }, [d]: s.history[d as Div] }, standin: s.standin,
    skus: gym ? [] : s.skus, moves: gym ? [] : trade ? s.moves : s.moves.filter(m => m.to === 'site' || m.reqId || m.boq), interco: gym ? [] : s.interco,
    ...(trade ? {} : { ships: [], sales: [], customers: [], cheques: [], quotes: [], orders: [], trips: [], lots: [], card: [], counts: [] }),
    ...(build ? {} : { boq: [], reports: [], certs: [], units: [], plan: [], issues: [], safety: [] }),
    ...(gym ? {} : { members: [], bookings: [], classes: [], checkins: [], supplies: [], faults: [], rounds: [], coached: [] }) }
}
