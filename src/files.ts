import { pagesOf } from './control'
import { FIN, role } from './rules'
import { full, person } from './leave'
import type { RoleId, State } from './types'

/* Papers and photos that belong to a record. The list travels with the record, the content is fetched only when somebody opens it. */
export const TYPES: Record<string, string> = { 'image/jpeg': 'Photo', 'image/png': 'Photo', 'image/webp': 'Photo', 'application/pdf': 'PDF' }
export const MAX = 640_000, PER = 12, DAILY = 120
/* The first bytes must say the same as the name, so a page or a program cannot be stored as a photo. */
export function sniff(b: Uint8Array): string | null {
  const at = (i: number, ...x: number[]) => x.every((v, j) => b[i + j] === v)
  if (at(0, 0xff, 0xd8, 0xff)) return 'image/jpeg'; if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png'
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp'; if (at(0, 0x25, 0x50, 0x44, 0x46, 0x2d)) return 'application/pdf'
  return null
}
/* Who may open the papers of one record: the people who can open the record itself, and are still allowed on its page. */
export function mayFile(s: State, who: RoleId, ref: string): boolean {
  const me = role(who), P = pagesOf(s, who), see = (...p: string[]) => p.some(x => P.includes(x)), co = (d: string) => me.div === 'central' || me.div === d, has = <T extends { id: string }>(l: T[]) => l.find(x => x.id === ref)
  const r = has(s.reqs); if (r) return r.by === who || r.steps.some(x => x.role === who || s.standin[x.role] === who) || (r.type !== 'payroll' && co(r.div) && see('/approvals', '/trail'))
  const p = has(s.papers); if (p) return p.by === who || (co(p.div) && see('/fin', '/desk', '/entry', '/trail'))
  const b = has(s.buys); if (b) return b.by === who || (co(b.div) && see('/fin', '/buy', '/trail') || (co(b.div) && b.div === 'fitness' && see('/shift')))
  const c = has(s.slips); if (c) { const d = c.loc === 'office' ? 'construction' : c.loc === 'gym' ? 'fitness' : 'trading'; return co(d) && see('/till', '/entry', '/trail') }
  if (has(s.orders)) return co('trading') && see('/orders', '/dispatch')
  if (has(s.ships)) return co('trading') && (see('/imports') || who === FIN.trading)
  if (has(s.units)) return co('construction') && see('/units', '/homes')
  const a = has(s.assets); if (a) return co(a.div) && see('/assets')
  const l = has(s.leaves); if (l) { const m = person(s, l.who); return l.kind !== 'away' && !!m && full(s, m, who) }
  return false
}
export const filesOf = (s: State, ref: string) => s.files.filter(f => f.ref === ref)
/* Once somebody agreed to a request, its papers stay with it. */
export const settled = (s: State, ref: string) => !!s.reqs.find(r => r.id === ref)?.steps.some(x => x.status === 'done') || !!s.leaves.some(l => l.id === ref && l.status !== 'waiting')
