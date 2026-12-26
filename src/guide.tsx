import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, X } from 'lucide-react'
import { useApp } from './store'
import { useLocation } from 'react-router-dom'
import { dayKey, icBalance, icOpen, role } from './rules'
import type { RoleId, State } from './types'

const PLACE = 'Floors 12 to 14'
const rq = (s: State) => s.reqs.find(r => r.type === 'site_material' && r.data.place === PLACE)
const mv = (s: State) => s.moves.find(m => m.reqId && m.reqId === rq(s)?.id)
const step = (s: State, r: RoleId) => rq(s)?.steps.some(x => x.role === r && x.status === 'done') || false
/* Who should sign in next. The sign in page reads it once. */
export const wish = { as: '', next: '' }
const typed = (s: State, p: State['papers'][0]) => p.by === 'book_trading' && dayKey(p.at) === s.day && p.status !== 'returned'
const po = (s: State) => s.orders.find(o => o.quote === 'PF 64' && o.status !== 'stopped')
let looked = false
const seen = () => (looked ||= location.hash.startsWith('#/accounts'))
const STEPS: { who: RoleId; to: string; text: string; done: (s: State) => boolean }[] = [
  { who: 'store', to: '/imports', text: 'A container of pipes is at the door. Count it, record the broken pieces, and see the true cost change.', done: s => s.ships[0].stage === 8 },
  { who: 'engineer', to: '/site', text: 'The site needs pipes for floors 12 to 14. Fill the sample list and send it.', done: s => !!rq(s) },
  { who: 'pm', to: '/approvals', text: 'The project manager checks the quantities.', done: s => step(s, 'pm') },
  { who: 'md_construction', to: '/approvals', text: 'It is above the first limit, so the managing director approves.', done: s => step(s, 'md_construction') },
  { who: 'ceo', to: '/approvals', text: 'It is above the top limit, so the CEO signs.', done: s => step(s, 'ceo') },
  { who: 'store', to: '/stock', text: 'The approved request is now a delivery. Send it to the site.', done: s => !!mv(s) && mv(s)!.status !== 'approved' },
  { who: 'engineer', to: '/site', text: 'Confirm what arrived. Report two broken waste pipes.', done: s => mv(s)?.status === 'received' },
  { who: 'finance', to: '/finance', text: 'The two companies disagree by the broken pipes. Issue the credit note.', done: s => mv(s)?.status === 'received' && !icOpen(s).length && icBalance(s) > 0 },
  { who: 'seller', to: '/orders?id=PF%2064', text: 'A guest house accepts its proforma. Write where the goods must go and send the request to the warehouse.', done: s => !!po(s) },
  { who: 'fin_trading', to: '/orders?at=money', text: 'Nothing leaves before the money is seen. Find the transfer of the guest house.', done: s => !!po(s)?.ok },
  { who: 'store', to: '/dispatch', text: 'The keeper picks the goods. The system names the place, and one lot for all the tiles.', done: s => s.trips.some(t => t.order === po(s)?.id) },
  { who: 'dispatch', to: '/dispatch', text: 'Another person counts at the gate, chooses a truck that can carry it and sends it out.', done: s => s.trips.some(t => t.order === po(s)?.id && t.status !== 'picked') },
  { who: 'dispatch', to: '/dispatch?tab=road', text: 'The signed slip comes back. The invoice, the stock card and the books are written by themselves.', done: s => s.trips.some(t => t.order === po(s)?.id && t.status === 'done') },
  { who: 'stock', to: '/inventory?tab=counts', text: 'The Inventory Controller asks for a count of the items that are due.', done: s => s.counts.some(c => dayKey(c.at) === s.day) },
  { who: 'agent', to: '/units', text: 'Hold home 18E for a visitor, then write down the 5% bank payment.', done: s => s.receipts.some(r => r.unit === '18E') || ['reserved', 'contracted'].includes(s.units.find(u => u.id === '18E')!.status) },
  { who: 'fin_construction', to: '/fin?tab=homes', text: 'The home is not sold yet. The finance head finds the money in the bank and confirms it.', done: s => ['reserved', 'contracted'].includes(s.units.find(u => u.id === '18E')!.status) },
  { who: 'reception', to: '/members', text: 'Lensa Tolossa is at the desk with an ended plan. Renew it, then check in.', done: s => s.checkins.some(c => c.id === 'M1000' && c.ok) },
  { who: 'hr', to: '/payroll', text: 'Prepare the salaries of the month and send them for approval.', done: s => s.payruns.some(p => p.month === s.day.slice(0, 7) && p.status !== 'stopped') },
  { who: 'fin_construction', to: '/bank', text: 'One line in the bank list has no owner. Match it with the home that is late.', done: s => s.feed.some(f => f.id === 'BL 80' && f.status === 'posted') },
  { who: 'timekeeper', to: '/attendance', text: 'Mark the day workers, change the few who are absent, and send the day.', done: s => !!s.sheet },
  { who: 'book_trading', to: '/entry', text: 'The bookkeeper of Trading fills the sample papers. The typed total must agree with the papers before they can go.', done: s => s.papers.some(p => typed(s, p)) },
  { who: 'acct_trading', to: '/desk', text: 'The accountant opens each paper, sees what it writes in the books, and accepts it.', done: s => s.papers.some(p => typed(s, p) && p.div === 'trading' && p.status !== 'entered' && p.status !== 'returned') },
  { who: 'md_trading', to: '/trail?id=BI%20209', text: 'A bill above the limit waits. The head of Trading sees its whole trail and agrees.', done: s => !!s.papers.find(p => p.id === 'BI 209')?.ok?.length },
  { who: 'fin_trading', to: '/fin?tab=pay', text: 'Only now can the finance head of Trading pay it. Pay that bill.', done: s => s.papers.find(p => p.id === 'BI 209')?.status === 'paid' },
  { who: 'cfo', to: '/accounts', text: 'Open the accounts. Every step above has already written its own entry.', done: s => s.tasks.some(t => t.from === 'ceo' && t.id !== 'IN 58') || seen() },
  { who: 'ceo', to: '/central', text: 'Everything above is now on one page. Send an instruction to a division.', done: s => s.tasks.some(t => t.from === 'ceo' && t.id !== 'IN 58') },
]
export function Guide({ onClose }: { onClose: () => void }) {
  const { s, who, signOut, reset, link } = useApp(), nav = useNavigate(), _at = useLocation(), [sure, setSure] = useState(false), i = STEPS.findIndex(x => !x.done(s)), at = i < 0 ? STEPS.length : i
  return <aside className="guide" aria-label="Walkthrough"><div className="shead"><h2>Walkthrough <small>{at} of {STEPS.length}</small></h2><button className="icon" aria-label="Close walkthrough" onClick={onClose}><X size={17} /></button></div>
    <ol>{STEPS.map((x, j) => { const ok = x.done(s); return <li key={j} className={ok ? 'ok' : j === at ? 'now' : ''}><i>{ok ? <Check size={13} /> : j + 1}</i><div><b>{role(x.who).title}</b><p>{x.text}</p>{j === at && <button className="btn main sm" onClick={() => { if (who === x.who) nav(x.to); else { wish.as = x.who; wish.next = x.to; signOut() } if (innerWidth < 1240) onClose() }}>{who === x.who ? 'Open this step' : 'Sign in for this step'}</button>}</div></li> })}</ol>
    {i < 0 && <p className="quiet">The whole story is done.</p>}{link !== 'shared' ? <button className="btn sm" onClick={() => { looked = false; reset() }}>Start again with fresh data</button> : who === 'ceo' && <button className={'btn sm' + (sure ? ' danger' : '')} onClick={() => { if (!sure) return setSure(true); looked = false; setSure(false); reset() }}>{sure ? 'Yes, everything of today is lost' : 'Fresh data for everybody'}</button>}</aside>
}
