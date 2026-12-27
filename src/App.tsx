import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Boxes, Building2, Dumbbell, Inbox, LogOut, Landmark, Network, Route as RouteIcon, type LucideIcon } from 'lucide-react'
import { Store, useApp } from './store'
import { bossOf, date, dayKey, DIV, hm, inbox, locOf, LOCS, role } from './rules'
import { USER } from './auth'
import { maySay } from './leave'
import { KV, Sheet, hasLogo, Logo } from './ui'
import { About, Approvals, Audit, Finance, Tasks } from './central'
import { Central } from './today'
import { Desk, Entry, Till } from './work'
import { Fin, Head, Trail } from './team'
import { Buying, Collect, CrewPlan, Floor, Homes, Measure, Rounds, Shift } from './trades'
import { Attendance, Coach, Room, SiteStore } from './crew'
import { Imports, Sales, Stock, Trading } from './trading'
import { Dispatch, Orders } from './orders'
import { Inventory } from './inventory'
import { Project, Site, Units } from './construction'
import { Members, Spa } from './fitness'
import { Guide, wish } from './guide'
import { Accounts, Bank, Invoices, Payroll } from './office'
import { Equipment } from './equipment'
import { DaysOff } from './daysoff'
import { Taxes } from './taxes'
import { History } from './past'
import { Landing } from './landing'
import { Rules } from './rulebook'
import { pagesOf } from './control'
import { Apartments, Catalogue, Membership } from './public'
import { Login } from './login'
import { LangRoot, LangSwitch, useLang } from './lang'
import { ThemeSwitch } from './theme'

/* Six places at most. Each opens with its own few tabs, so nobody reads a long menu. */
const GROUPS: { id: string; name: string; I: LucideIcon; pages: [string, string][] }[] = [
  { id: 'home', name: 'Overview', I: Network, pages: [['/central', 'Group overview'], ['/head', 'My company']] },
  { id: 'requests', name: 'Requests', I: Inbox, pages: [['/approvals', 'Approvals'], ['/tasks', 'Instructions'], ['/leave', 'Days off'], ['/control', 'Rules and targets'], ['/trail', 'Paper trail'], ['/history', 'History'], ['/audit', 'Activity record']] },
  { id: 'money', name: 'Money', I: Landmark, pages: [['/fin', 'Money today'], ['/till', 'Cash desk'], ['/desk', 'My desk'], ['/entry', 'Paper entry'], ['/finance', 'Group finance'], ['/accounts', 'Accounts'], ['/payroll', 'Payroll'], ['/taxes', 'Tax reports'], ['/invoices', 'Invoices'], ['/bank', 'Bank'], ['/assets', 'Equipment']] },
  { id: 'trading', name: 'Trading', I: Boxes, pages: [['/floor', 'Showroom 1'], ['/collect', 'Collection'], ['/trading', 'Today'], ['/orders', 'Orders'], ['/dispatch', 'Warehouse gate'], ['/inventory', 'Inventory'], ['/stock', 'Stock'], ['/imports', 'Imports'], ['/sales', 'Sales and cash']] },
  { id: 'construction', name: 'Construction', I: Building2, pages: [['/crewplan', 'Teams'], ['/measure', 'Measuring'], ['/buy', 'Buying'], ['/homes', 'Buyers'], ['/project', 'Project cost'], ['/units', 'Apartments'], ['/site', 'Site'], ['/sitestore', 'Site store'], ['/attendance', 'Attendance']] },
  { id: 'fitness', name: 'Fitness', I: Dumbbell, pages: [['/shift', 'The shift'], ['/rounds', 'My rounds'], ['/members', 'Members'], ['/spa', 'Spa and classes'], ['/coach', 'My members'], ['/room', 'My treatments']] },
]
const PAGES: Record<string, () => React.ReactElement> = { '/central': Central, '/control': Rules, '/approvals': Approvals, '/tasks': Tasks, '/finance': Finance, '/audit': Audit, '/accounts': Accounts, '/assets': Equipment, '/leave': DaysOff, '/payroll': Payroll, '/taxes': Taxes, '/history': History, '/invoices': Invoices, '/bank': Bank, '/trading': Trading, '/imports': Imports, '/stock': Stock, '/sales': Sales, '/project': Project, '/site': Site, '/units': Units, '/members': Members, '/spa': Spa, '/entry': Entry, '/desk': Desk, '/till': Till, '/sitestore': SiteStore, '/attendance': Attendance, '/coach': Coach, '/room': Room, '/head': Head, '/fin': Fin, '/trail': Trail, '/collect': Collect, '/floor': Floor, '/measure': Measure, '/crewplan': CrewPlan, '/buy': Buying, '/homes': Homes, '/shift': Shift, '/rounds': Rounds, '/orders': Orders, '/dispatch': Dispatch, '/inventory': Inventory }

const LINK: Record<string, [string, string]> = { checking: ['Connecting', 'Looking for the shared copy'], shared: ['Shared, live', 'Everybody on this address sees the same data'], device: ['This device only', 'Changes stay in this browser'], lost: ['No connection', 'Changes are not saved until it returns'] }
const Toast = () => { const { toast } = useApp(); return toast && <div className={'toast' + (toast.bad ? ' bad' : '')} role={toast.bad ? 'alert' : 'status'} key={toast.n}>{toast.text}</div> }

function Shell() {
  const { s, who, link } = useApp(), loc = useLocation(), [acc, setAcc] = useState(false), [guide, setGuide] = useState(false)
  useEffect(() => { window.scrollTo(0, 0); const a = document.querySelector<HTMLElement>('.tabs .active'), n = a?.parentElement; if (a && n) n.scrollLeft = a.offsetLeft - n.offsetLeft - (n.clientWidth - a.offsetWidth) / 2 }, [loc.pathname, who])
  if (loc.pathname === '/about') return <div className="solo"><About /></div>
  const open = { '/catalogue': Catalogue, '/apartments': Apartments, '/membership': Membership }[loc.pathname]; if (open) { const P = open; return <P /> }
  if (!who) return loc.pathname === '/' ? <Landing /> : loc.pathname === '/login' ? <><Login /><Toast /></> : <Navigate to={wish.as ? '/login?as=' + wish.as : '/login'} replace state={{ next: wish.as ? wish.next : loc.pathname + loc.search }} />
  if (link === 'checking') return <div className="opening" role="status"><i /><p>Opening your workspace</p></div>
  const me = { ...role(who), pages: pagesOf(s, who) }, wait = inbox(s, who).length, jobs = s.tasks.filter(t => (t.to === who && (t.status === 'sent' || t.status === 'accepted')) || (t.from === who && t.status === 'done')).length
  const off = s.leaves.filter(l => maySay(s, l, who)).length
  const badge = (p: string) => (p === '/approvals' ? wait : p === '/tasks' ? jobs : p === '/leave' ? off : 0)
  const mine = GROUPS.map(g => ({ ...g, pages: g.pages.filter(p => me.pages.includes(p[0])) })).filter(g => g.pages.length).sort((a, b) => Number(b.pages.some(p => p[0] === me.home)) - Number(a.pages.some(p => p[0] === me.home)))
  const at = mine.find(g => g.pages.some(p => p[0] === loc.pathname)) || mine[0], first = (g: typeof at) => (g.pages.find(p => p[0] === me.home) || g.pages[0])[0]
  return <div className="shell">
    <aside className="rail"><Link to={me.home} className="brand">{hasLogo(me.div) ? <Logo d={me.div} /> : <><b>Dejene Lemessa</b><span>{me.div === 'central' ? 'Group' : DIV[me.div].short}</span></>}</Link><nav aria-label="Main">{mine.map(g => { const n = g.pages.reduce((a, p) => a + badge(p[0]), 0); return <Link key={g.id} to={first(g)} className={`t-${g.id}${g === at ? ' active' : ''}`} aria-current={g === at ? 'true' : undefined}><I i={g.I} />{n > 0 && <em>{n}</em>}<span>{g.name}</span></Link> })}</nav></aside>
    <div className="work">
      <header className={`top t-${at.id}`}>
        <Link to={me.home} className="mbrand">{me.div === 'central' ? 'Dejene Lemessa' : DIV[me.div].short}</Link>
        {at.pages.length > 1 && <nav className="tabs" aria-label={at.name}>{at.pages.map(([p, x]) => <NavLink key={p} to={p}>{p === '/floor' && who ? LOCS[locOf(who)] : x}{badge(p) > 0 && <em>{badge(p)}</em>}</NavLink>)}</nav>}
        <div className="tools"><span className={'conn ' + link} title={LINK[link][1]}><i /><span>{LINK[link][0]}</span></span><button className="tool walk" onClick={() => setGuide(!guide)} aria-pressed={guide}><RouteIcon size={18} /><span>Walkthrough</span></button><LangSwitch /><ThemeSwitch />
          <button className="me" onClick={() => setAcc(true)} aria-label={`Signed in as ${me.title}. Open your account`}><i translate="no">{me.person[0]}</i><span><b>{me.person}</b><small>{me.title}</small></span></button></div>
      </header>
      <main key={who}><Routes>{Object.entries(PAGES).map(([p, P]) => <Route key={p} path={p} element={me.pages.includes(p) ? <P /> : <Navigate to={me.home} replace />} />)}<Route path="*" element={<Navigate to={me.home} replace />} /></Routes></main>
      <footer className="foot"><span>Demonstration with sample data</span><Link to="/about" className="lnk">What is sample and what is confirmed</Link></footer>
    </div>
    {acc && <Account onClose={() => setAcc(false)} />}
    {guide && <Guide onClose={() => setGuide(false)} />}
    <Idle />
    <Toast />
  </div>
}
const I = ({ i: X }: { i: LucideIcon }) => <X size={22} strokeWidth={1.8} />

/* Nobody touched the page for 15 minutes: sign out, and warn one minute before. Tabs of the same browser count together. */
export const QUIET = 15 * 60e3, WARN = 60e3, TOUCH = 'dl-group-touch'
const last = () => { try { return Number(localStorage.getItem(TOUCH)) || 0 } catch { return 0 } }
const touch = () => { try { localStorage.setItem(TOUCH, String(Date.now())) } catch { /* memory only */ } }
function Idle() {
  const { signOut } = useApp(), [left, setLeft] = useState<number | null>(null), warn = useRef(false)
  useEffect(() => {
    let mem = Date.now(), wrote = 0; const out = () => { try { sessionStorage.setItem('dl-idle', '1') } catch { /* no note then */ } signOut() }
    const seen = () => { if (warn.current) return; if (Date.now() - Math.max(mem, last()) >= QUIET) return out(); mem = Date.now(); if (mem - wrote > 5000) { wrote = mem; touch() } }
    const look = () => { const gap = Date.now() - Math.max(mem, last()); if (gap >= QUIET) out(); else { warn.current = gap >= QUIET - WARN; setLeft(warn.current ? Math.ceil((QUIET - gap) / 1000) : null) } }
    const stay = () => { warn.current = false; mem = Date.now(); touch(); setLeft(null) }; addEventListener('dl-stay', stay)
    const ev = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'], back = () => { if (!document.hidden) look() }; touch(); for (const e of ev) addEventListener(e, seen, { passive: true, capture: true }); document.addEventListener('visibilitychange', back); const t = setInterval(look, 1000)
    return () => { clearInterval(t); for (const e of ev) removeEventListener(e, seen, true); document.removeEventListener('visibilitychange', back); removeEventListener('dl-stay', stay) }
  }, [])
  return left === null ? null : <Sheet small title="Are you still there?" onClose={() => dispatchEvent(new Event('dl-stay'))}><p>Nobody used this page for a while. To protect the company data you will be signed out.</p><b className="big" role="timer">{left} seconds</b><button className="btn main" onClick={() => dispatchEvent(new Event('dl-stay'))}>I am still here</button></Sheet>
}

/* The profile of the person who signed in, and of nobody else. To be another person, sign out and sign in. */
function Account({ onClose }: { onClose: () => void }) {
  const { s, who, signOut } = useApp(), nav = useNavigate(), me = role(who!), did = s.log.filter(x => x.role === who).slice(0, 5), boss = bossOf(me.id)
  return <Sheet title="My profile" onClose={onClose}>
    <div className="idcard"><i translate="no">{me.person[0]}</i><div><b>{me.person}</b><span>{me.title}</span></div></div>
    <KV rows={[['Company', me.div === 'central' ? 'Central management' : DIV[me.div].name], ['User name', <span translate="no">{USER[me.id]}</span>], ['My work', me.job], ...(boss ? [['Reports to', role(boss).title] as [string, string]] : [])]} />
    <div><h3>What I did last</h3>{did.length ? <ul className="plain">{did.map((x, i) => <li key={i}><span>{x.text}</span><small>{dayKey(x.at) === s.day ? hm(x.at) : date(x.at)}</small></li>)}</ul> : <p className="quiet">Nothing yet today.</p>}</div>
    <button className="btn wide" onClick={() => { signOut(); nav('/') }}><LogOut size={16} />Sign out</button>
  </Sheet>
}
function Tongue() { return <Shell key={useLang()} /> }
export default function App() { return <LangRoot><Store><Tongue /></Store></LangRoot> }
