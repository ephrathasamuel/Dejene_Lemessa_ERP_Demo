import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowRight, CheckCheck, ChevronRight, CircleAlert } from 'lucide-react'
import { pagesOf } from './control'
import { useApp } from './store'
import { alerts, birr, br, cashOf, dayKey, DIV, EXECS, hm, LOCS, mon, monthMoney, mState, num, pct, project, role, series, sku, todos, saleText } from './rules'
import { results } from './books'
import { NewTask } from './central'
import { Card, Page, Seg } from './ui'
import type { Div, State } from './types'

/* The overview answers three questions and stops: what is happening, what waits for me, how is the money. */
const DIVS: Div[] = ['trading', 'construction', 'fitness']
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
/* A number that runs to its new value, so a change by somebody else is seen. */
function Count({ n, show = br }: { n: number; show?: (n: number) => string }) {
  const [v, set] = useState(() => (still() ? n : n * 0.82)), at = useRef(v); at.current = v
  useEffect(() => { if (still()) { set(n); return } let raf = 0; const from = at.current, t0 = performance.now(), go = (t: number) => { const p = Math.max(0, Math.min(1, (t - t0) / 700)); set(p === 1 ? n : from + (n - from) * (1 - Math.pow(1 - p, 3))); if (p < 1) raf = requestAnimationFrame(go) }; raf = requestAnimationFrame(go); return () => cancelAnimationFrame(raf) }, [n])
  return <>{show(v)}</>
}

interface Ev { id: string; at: number; div: Div; text: string; to: string; big: number }
function events(s: State): Ev[] {
  const o: Ev[] = [], add = (at: number | undefined, div: Div, text: string, to: string, big = 0, id = '') => { if (at && dayKey(at) === s.day) o.push({ id: `${div}${at}${id}${text}`, at, div, text, to, big }) }
  for (const x of s.sales) if (x.status === 'done') add(x.at, 'trading', `${LOCS[x.loc]} sold ${saleText(s, x)}, ${birr(x.total)}`, '/sales', x.total, x.id)
  for (const m of s.moves) { const d: Div = m.to === 'site' ? 'construction' : 'trading', to = m.to === 'site' ? 'the site' : LOCS[m.to]; add(m.sentAt, 'trading', `${m.id} left for ${to}`, '/stock?tab=moves'); add(m.gotAt, d, `${m.id} arrived at ${to}`, d === 'trading' ? '/stock?tab=moves' : '/site') }
  for (const r of s.reports) add(r.at, 'construction', `Daily report sent, ${r.workers} workers`, '/project?tab=reports')
  for (const u of s.units) { for (const p of u.pays) add(p.at, 'construction', `Buyer of home ${u.id} paid ${birr(p.amount)}`, '/units', p.amount, p.ref); if (u.status === 'held') add(u.until, 'construction', `The hold on home ${u.id} ends`, '/units') }
  for (const r of s.reqs) add(r.at, r.div, `Request: ${r.title}`, `/approvals?id=${encodeURIComponent(r.id)}`, r.amount, r.id)
  for (const c of s.classes) add(c.start, 'fitness', `${c.name}, ${c.booked} of ${c.cap} places`, '/spa')
  for (const b of s.bookings) if (b.status !== 'noshow') add(b.start, 'fitness', `${b.service}, ${b.room}`, '/spa', 0, b.id)
  for (const c of s.checkins) if (c.ok) add(c.at, 'fitness', 'A member checked in', '/members', 1, c.id)
  for (const t of s.tasks) if (t.status !== 'closed' && role(t.to).div !== 'central') add(t.due, role(t.to).div as Div, `Due: ${t.title}`, '/tasks')
  return o.sort((a, b) => a.at - b.at)
}
const H0 = 6, H1 = 22
/* The rooms inside one company, each with its own line. */
const PART: Record<Div, [string, (e: Ev) => boolean][]> = { trading: [['Showrooms', e => e.to === '/sales'], ['Warehouse', e => e.to !== '/sales']], construction: [['The tower', e => e.to !== '/units'], ['Golden Palace', e => e.to === '/units']], fitness: [['Gym', e => e.to !== '/spa'], ['Spa and classes', e => e.to === '/spa']] }
/* The group page leaves out single treatments, classes and check ins. They are one line of numbers there. */
export function Day({ only, brief }: { only?: Div; brief?: boolean }) {
  const { s } = useApp(), [now, setNow] = useState(Date.now()), [on, setOn] = useState<string | null>(null), list = useMemo(() => events(s).filter(e => (!only || e.div === only) && !(brief && (e.to === '/spa' || e.big === 1))), [s, only, brief]), day0 = new Date(s.now).setHours(H0, 0, 0, 0), x = (t: number) => Math.max(0, Math.min(100, (t - day0) / ((H1 - H0) * 36e5) * 100))
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 20_000); return () => clearInterval(t) }, [])
  const quiet = brief ? `${num(s.checkins.filter(c => c.ok && dayKey(c.at) === s.day).length)} members checked in, ${num(s.bookings.filter(b => b.status !== 'noshow' && dayKey(b.start) === s.day).length)} spa visits booked today` : ''
  const past = list.filter(e => e.at <= now), last = past[past.length - 1], next = list.find(e => e.at > now), e = list.find(z => z.id === on)
  const line = (k: string, z?: Ev) => z && <Link to={z.to} className={'t-' + z.div}><small>{k}</small><time>{hm(z.at)}</time><span>{z.text}</span><ChevronRight size={16} /></Link>
  return <section className="day" aria-label={only ? 'The day in this company' : 'The day in the three companies'}><div className="lanes3" onMouseLeave={() => setOn(null)}>
    {(only ? PART[only].map(([n, f]) => ({ k: n, n, d: only, a: list.filter(f) })) : DIVS.map(d => ({ k: d as string, n: DIV[d].short, d, a: list.filter(z => z.div === d) }))).map(({ k, n, d, a }) => { return <div key={k} className={'t-' + d}><b>{n}</b><div>{a.map((z, i) => <button key={z.id} tabIndex={-1} aria-hidden="true" className={(z.at > now ? 'soon' : '') + (z.id === (e || last)?.id ? ' on' : '')} style={{ left: x(z.at) + '%', ['--s' as any]: `${z.big === 1 ? 7 : z.big > 1e6 ? 22 : z.big > 3e4 ? 17 : 12}px`, ['--r' as any]: z.big === 1 ? '0px' : '2px', animationDelay: Math.min(i * 25, 700) + 'ms' }} onMouseEnter={() => setOn(z.id)} onClick={() => setOn(z.id)} />)}{!a.length && <small>{d === 'fitness' && quiet ? quiet : 'Nothing recorded yet today'}</small>}</div></div> })}
    <div className="hrs" aria-hidden="true"><b /><div>{[6, 9, 12, 15, 18, 21].map(h => <span key={h} style={{ left: (h - H0) / (H1 - H0) * 100 + '%' }}>{String(h).padStart(2, '0')}:00</span>)}</div></div>
    <div className="nowl" aria-hidden="true"><b /><div><i style={{ left: x(now) + '%' }}><span className={x(now) > 92 ? 'end' : ''}>{hm(now)}</span></i></div></div></div>
    <div className="dayl">{e ? line(e.at > now ? 'Coming' : 'Earlier', e) : <>{line('Just now', last)}{line('Next', next)}</>}</div></section>
}

/* One matter at a time. The rest wait behind it. */
export function Decide() {
  const { s, who } = useApp(), all = todos(s, who!), [i, setI] = useState(0), n = all.length, x = all[Math.min(i, n - 1)]
  if (!x) return <section className="one done"><CheckCheck size={26} /><h2>Nothing waits for you</h2><p>New requests appear here by themselves.</p></section>
  return <section className="one" aria-label="Your turn"><p>{n === 1 ? 'One thing waits for you' : `${num(n)} things wait for you`}</p><div key={x.id}><h2>{x.text}</h2><p>{x.note}</p></div><div className="acts"><Link to={x.to} className="btn main">{x.act}<ArrowRight size={16} /></Link>{n > 1 && <button className="btn" onClick={() => setI((Math.min(i, n - 1) + 1) % n)}>Next one</button>}</div>{n > 1 && <span className="pips" aria-hidden="true">{all.slice(0, 8).map((y, j) => <i key={y.id} className={y === x ? 'on' : ''} />)}</span>}</section>
}

/* Six months in one picture. Choosing a company keeps the same bars and removes the others. */
export function Money({ only }: { only?: Div }) {
  const { s } = useApp(), [d, setD] = useState<'all' | Div>(only || 'all'), ds = d === 'all' ? DIVS : [d], sum = (f: (d: Div) => number) => ds.reduce((a, x) => a + f(x), 0), S = Object.fromEntries(DIVS.map(x => [x, series(s, x)])) as Record<Div, number[]>, tot = [0, 1, 2, 3, 4, 5].map(i => ds.reduce((a, x) => a + S[x][i], 0)), max = Math.max(...tot, 1), m = new Date(s.now).getMonth(), [on, setOn] = useState<number | null>(null), i = on ?? 5
  const got = sum(x => monthMoney(s, x)), out = sum(x => monthMoney(s, x, 'out')), p = project(s)
  const more: Record<Div, [string, string]> = { trading: [`${s.ships.filter(h => h.stage < 7).length} shipments on the way`, '/trading'], construction: [`The tower is ${pct(p.progress)} finished`, '/project'], fitness: [`${num(s.members.filter(x => ['active', 'expiring'].includes(mState(s, x))).length)} active members`, '/members'] }
  return <section className="card money"><div className="chead"><h2>Money received</h2>{!only && <Seg label="Company" value={d} onChange={v => { setD(v as Div); setOn(null) }} items={[['all', 'Group'], ...DIVS.map(x => [x, <><i className="dot" style={{ background: DIV[x].color }} />{DIV[x].short}</>] as [string, React.ReactNode])]} />}</div>
    <div className="mrow"><div><b className="huge">{on === null ? <Count n={got} /> : br(tot[i])}</b><p className="quiet">{on === null ? 'This month so far' : mon(m - 5 + i)}</p><dl><div><dt>Paid out</dt><dd><Count n={out} /></dd></div><div><dt>In cash and bank</dt><dd><Count n={sum(x => cashOf(s, x))} /></dd></div></dl>{d !== 'all' ? <Link to={more[d][1]} className={'lnk t-' + d}>{more[d][0]}</Link> : <Link to="/finance" className="lnk">Compare the companies</Link>}</div>
      <div className="mbars" role="img" aria-label={`Money received by month: ${tot.map((n, j) => `${mon(m - 5 + j)} ${br(n)}`).join(', ')}`} onMouseLeave={() => setOn(null)}>{tot.map((_, j) => <div key={j} className={j === i ? 'on' : ''} onMouseEnter={() => setOn(j === 5 ? null : j)} onClick={() => setOn(j === 5 ? null : j)}><div>{DIVS.map(x => <i key={x} style={{ height: ds.includes(x) ? `${S[x][j] / max * 100}%` : '0%', background: DIV[x].color }} />)}</div><span>{mon(m - 5 + j)}</span></div>)}</div></div></section>
}
/* The first look of the chief executive: what was earned, what stays, and whether money comes in or goes out. */
function Results() {
  const { s, who } = useApp(), R = results(s), flow = (d: Div) => monthMoney(s, d) - monthMoney(s, d, 'out'), all = DIVS.reduce((a, d) => a + flow(d), 0), G = R.group, HOME: Record<Div, string> = { trading: '/trading', construction: '/project', fitness: '/members' }, low = (n: number) => (n < 0 ? 'bad' : '')
  return <section className="card results" aria-label="How the group is doing"><dl>
    <div><dt>Revenue</dt><dd><Count n={G.income} /></dd><small>This year so far</small></div>
    <div><dt>Net profit</dt><dd className={low(G.net)}><Count n={G.net} /></dd><small>{pct(G.net / G.income)} of revenue, after {br(G.tax)} estimated tax</small></div>
    <div><dt>Cash flow</dt><dd className={low(all)}><Count n={all} /></dd><small>This month, money in less money out</small></div></dl>
    <ul>{DIVS.map(d => <li key={d}><Link to={pagesOf(s, who!).includes(HOME[d]) ? HOME[d] : role(who!).home}><b><i className="dot" style={{ background: DIV[d].color }} />{DIV[d].short}</b><span><small>Revenue</small>{R[d].income ? br(R[d].income) : 'After handover'}</span><span className={low(R[d].net)}><small>Net profit</small>{br(R[d].net)}</span><span className={low(flow(d))}><small>Cash flow</small>{br(flow(d))}</span></Link></li>)}</ul></section>
}
function Critical() {
  const { s } = useApp(), al = alerts(s), bad = al.filter(a => a.level === 'bad'), rest = al.filter(a => a.level !== 'bad'), [more, setMore] = useState(false)
  return <Card title={bad.length ? 'Critical now' : 'Nothing critical now'} right={bad.length > 0 && <em className="cnt">{bad.length}</em>} className="watch crit"><ul className="alerts">{[...bad, ...(more ? rest : [])].map((a, i) => <li key={i}><Link to={a.to}>{a.level === 'bad' ? <CircleAlert size={19} className="bad" /> : <AlertTriangle size={18} className="warn" />}<span className={a.level === 'bad' ? 'strong' : ''}>{a.text}</span><ChevronRight size={16} /></Link></li>)}</ul>{rest.length > 0 && <button className="lnk" onClick={() => setMore(!more)}>{more ? 'Show only critical' : `${rest.length} smaller ${rest.length === 1 ? 'matter' : 'matters'}`}</button>}</Card>
}
export function Central() {
  const { s, who } = useApp(), [send, setSend] = useState(false), h = new Date().getHours(), hi = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
  return <Page title={`${hi}, ${role(who!).person.split(' ')[0]}`} sub={new Date(s.now).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} right={EXECS.includes(who!) && <button className="btn" onClick={() => setSend(true)}>Send an instruction</button>}>
    <div className="over boss"><div className="lcol"><Results /><Money /></div><aside><Critical /><Decide /></aside></div><Day brief />
    {send && <NewTask onClose={() => setSend(false)} />}
  </Page>
}
