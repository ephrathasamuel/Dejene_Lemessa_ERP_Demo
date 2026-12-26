import { stage } from './flow'
import { ACCT, BOOK, FIN, HEAD, payRoute, role, TILLS, toPay } from './rules'
import type { Div, Req, RoleId, State } from './types'

/* One paper from the first hand to the last. Built from the records, so nobody keeps it by hand. */
export interface Stop { role: RoleId; text: string; at?: number; state: 'done' | 'now' | 'later' | 'back' }
export interface Doc { id: string; div: Req['div']; kind: string; title: string; amount: number; at: number; stops: Stop[]; now?: Stop }
type Raw = [role: RoleId, done: string, todo: string, ok: boolean, at?: number]
const REFUND = 'Refund'
const REQ: Partial<Record<Req['type'], string>> = { payment_cert: 'Contractor payment', site_material: 'Site materials', purchase_order: 'Import order', payroll: 'Salaries', journal: 'Book entry', asset_out: 'Equipment leaves', unit_contract: 'Home contract', unit_refund: REFUND, gym_refund: REFUND, variation: 'Change of work' }

function line(s: State, ref: string, raw: Raw[], over = false): Stop[] {
  let open = false
  return raw.map(([r, done, todo, ok, at]) => {
    if (ok) return { role: r, text: done, at: at ?? s.log.find(x => x.ref === ref && x.role === r)?.at, state: 'done' as const }
    const state = over || open ? 'later' as const : 'now' as const; open = true; return { role: r, text: todo, state }
  })
}
const bill = (p: State['papers'][0]): Raw[] => {
  const in_ = p.status === 'posted' || p.status === 'paid'
  return [[ACCT[p.div], 'Checked it and wrote it in the books', 'Checks it', in_], ...payRoute(p).map((r): Raw => [r, 'Agreed to pay', 'Must agree, the bill is large', p.status === 'paid' || !!p.ok?.includes(r)]), [FIN[p.div], 'Paid it', 'Pays it', p.status === 'paid']]
}
export function docs(s: State): Doc[] {
  const o: Doc[] = [], add = (d: Omit<Doc, 'now'>) => o.push({ ...d, now: d.stops.find(x => x.state === 'now' || x.state === 'back') })
  for (const p of s.papers) {
    if (s.buys.some(b => b.paper === p.id)) continue
    const st = p.status === 'returned' ? [...line(s, p.id, [[p.by, 'Typed it', '', true, p.at], [ACCT[p.div], 'Sent it back', '', true]]), { role: p.by, text: 'Corrects it', state: 'back' as const }] : line(s, p.id, [[p.by, p.kind === 'wages' ? 'Sent the day' : 'Typed it', '', true, p.at], ...bill(p)])
    add({ id: p.id, div: p.div, kind: p.kind === 'wages' ? 'Day wages' : 'Bill', title: `${p.party}, ${p.what}`, amount: toPay(p), at: p.at, stops: st })
  }
  for (const b of s.buys) {
    const p = s.papers.find(x => x.id === b.paper), q = b.quotes[b.pick ?? 0], buyer = b.div === 'fitness' ? 'sup_fitness' as RoleId : 'purchaser' as RoleId, big = b.status === 'boss' || s.log.some(x => x.ref === b.id && x.role === HEAD[b.div])
    add({ id: b.id, div: b.div, kind: 'Small purchase', title: b.what, amount: b.pick !== undefined ? q.price : 0, at: b.at, stops: line(s, b.id, [[b.by, 'Asked for it', '', true, b.at], [buyer, 'Collected three offers', 'Collects three offers', b.status !== 'asked'], [FIN[b.div], `Chose ${q?.party || 'the supplier'}`, 'Chooses the supplier', b.pick !== undefined], ...(big ? [[HEAD[b.div], 'Agreed', 'Must agree, above the limit', b.status === 'agreed' || b.status === 'bought'] as Raw] : []), [buyer, 'Bought it', 'Buys it and brings the bill', b.status === 'bought'], ...(p ? bill(p) : [[ACCT[b.div], '', 'Checks the bill', false] as Raw, [FIN[b.div], '', 'Pays the bill', false] as Raw])]) })
  }
  for (const d of s.drops) { const div = TILLS[d.loc].div; add({ id: d.id, div, kind: 'Cash to the bank', title: `${TILLS[d.loc].name}, slip ${d.ref}`, amount: d.amount, at: d.at, stops: line(s, d.id, [[d.by, 'Counted the drawer', '', true, d.at], [d.by, 'Took it to the bank', '', true, d.at], [FIN[div], 'Saw it on the bank list', 'Compares it with the bank list', d.status === 'seen']]) }) }
  for (const x of s.slips) { const div = TILLS[x.loc].div, by = ({ office: 'cashier_construction', gym: 'cashier_fitness' } as Record<string, RoleId>)[x.loc] || 'cashier'; add({ id: x.id, div, kind: 'Small cost', title: `${x.what}, ${x.to}`, amount: x.amount, at: x.at, stops: line(s, x.id, [[by, 'Paid it from the drawer', '', true, x.at], [BOOK[div], 'Filed the receipt', 'Files the receipt', !!x.filed]]) }) }
  for (const o of s.orders) {
    const q = s.quotes.find(x => x.id === o.quote), t = s.trips.filter(x => x.order === o.id), boss = q && q.ask, last = t[0], g = stage(s, o), sent = g === 'road' || g === 'done', L = s.log.filter(x => x.ref === o.id)
    const raw: Raw[] = [[q?.by || o.by, 'Wrote the proforma', '', true, q?.at], ...(boss ? [[boss, 'Agreed to the discount', '', true, s.log.find(x => x.ref === q!.id && x.role === boss)?.at] as Raw] : []), [o.by, 'Sent the request to the warehouse', '', true, o.at], ['fin_trading', o.pay === 'Credit' ? 'The credit limit was enough' : 'Found the money in the bank', 'Looks for the money in the bank', !!o.ok, o.ok], ['store', 'Picked the goods', 'Picks the goods', g === 'load' || sent, last?.at], ['dispatch', 'Loaded and sent them', 'Loads and sends them', sent, last?.sentAt], ['dispatch', 'Brought the signed slip, the invoice is made', 'Brings the signed slip', g === 'done', last?.gotAt || L[0]?.at]]
    const st = line(s, o.id, raw, o.status === 'stopped'); add({ id: o.id, div: 'trading', kind: 'Customer order', title: `${o.customer}, ${o.lines.length} ${o.lines.length === 1 ? 'item' : 'items'}`, amount: o.total, at: o.at, stops: o.status === 'stopped' ? st.filter(x => x.state === 'done') : st })
  }
  for (const r of s.reqs) {
    const end = r.status === 'rejected', ok = r.status === 'approved', c = s.certs.find(x => x.reqId === r.id), m = s.moves.find(x => x.reqId === r.id)
    const st: Stop[] = [{ role: r.by, text: 'Raised it', at: r.at, state: 'done' }]; let open = false
    for (const x of r.steps) { if (x.status === 'done') st.push({ role: x.role, text: x.kind === 'check' ? 'Checked it' : x.kind === 'sign' ? 'Signed it' : 'Approved it', at: x.at, state: 'done' }); else if (x.status === 'waiting') { st.push({ role: x.role, text: x.kind === 'check' ? 'Checks it' : x.kind === 'sign' ? 'Signs it' : 'Approves it', state: end || r.status === 'returned' || open ? 'later' : 'now' }); open = true } else st.push({ role: x.role, text: x.status === 'returned' ? 'Sent it back' : 'Said no', at: x.at, state: 'done' }) }
    if (r.status === 'returned') st.push({ role: r.by, text: 'Corrects it', state: 'back' })
    const next: Raw[] = r.type === 'payment_cert' ? [['fin_construction', 'Paid the contractor', 'Pays the contractor', c?.status === 'paid']] : r.type === 'site_material' ? [['store', 'Sent the materials', 'Sends the materials', !!m && m.status !== 'approved', m?.sentAt], ['engineer', 'Counted them on the site', 'Counts them on the site', m?.status === 'received', m?.gotAt]] : r.type === 'payroll' ? [['finance', 'Paid the salaries', 'Pays the salaries', s.payruns.some(p => p.reqId === r.id && p.status === 'paid')]] : []
    if (!end) st.push(...line(s, r.id, next, !ok))
    add({ id: r.id, div: r.div, kind: REQ[r.type] || 'Request', title: r.title, amount: r.amount, at: r.at, stops: end ? st.filter(x => x.state === 'done') : st })
  }
  return o.sort((a, b) => b.at - a.at)
}
export const docsOf = (s: State, who: RoleId) => { const d = role(who).div; return docs(s).filter(x => (d === 'central' ? true : x.div === d as Div) && (x.kind !== 'Salaries' || d === 'central')) }
