import { useMemo, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { useApp } from './store'
import { Csv } from './csv'
import { Card, Empty, Field, More, Page, Seg, Sheet, Stat } from './ui'
import { birr, br, DAY, dayKey, DIV, hm, num, role, TILLS } from './rules'
import { addMonth } from './tax'
import type { Div, Log, Money, State } from './types'

const DIVS: Div[] = ['trading', 'construction', 'fitness'], noon = (d: string) => new Date(d + 'T12:00')
const long = (d: string) => { const x = noon(d); return `${x.toLocaleDateString('en-GB', { weekday: 'long' })} ${x.getDate()} ${x.toLocaleDateString('en-GB', { month: 'short' })}` }
const WHY = ['/central', '/head', '/fin', '/desk', '/finance', '/accounts']
export interface Past { day: string; inn: number; out: number; money: Money[]; log: Log[]; closes: State['closes'] }
/* Every day with work in it, read from the same records the other pages use. */
export function pastOf(s: State, from: string, to: string, d: Div | 'all', only?: string): Past[] {
  const m = new Map<string, Past>(), at = (day: string) => { let x = m.get(day); if (!x) m.set(day, x = { day, inn: 0, out: 0, money: [], log: [], closes: [] }); return x }, ok = (day: string) => day >= from && day <= to
  if (!only) for (const x of s.money) { if (x.own || (d !== 'all' && x.div !== d)) continue; const day = dayKey(x.at); if (!ok(day)) continue; const p = at(day); p.money.push(x); if (x.dir === 'in') p.inn += x.amount; else p.out += x.amount }
  for (const x of s.log) { const day = dayKey(x.at); if (ok(day) && (only ? x.role === only : d === 'all' || role(x.role).div === d)) at(day).log.push(x) }
  if (!only) for (const c of s.closes) if (ok(c.day) && (d === 'all' || TILLS[c.loc].div === d)) at(c.day).closes.push(c)
  return [...m.values()].sort((a, b) => b.day.localeCompare(a.day))
}
export function History() {
  const { s, who } = useApp(), me = role(who!), boss = me.pages.some(p => WHY.includes(p)), all = me.div === 'central', [span, setSpan] = useState('30'), [d, setD] = useState<string>(all ? 'all' : me.div), [open, setOpen] = useState<string | null>(null), first = addMonth(s.day.slice(0, 7), -1) + '-01', [a, setA] = useState(first), [b, setB] = useState(s.day)
  const back = (n: number) => dayKey(noon(s.day).getTime() - n * DAY), [from, to] = span === '7' ? [back(6), s.day] : span === '30' ? [back(29), s.day] : span === 'month' ? [s.day.slice(0, 7) + '-01', s.day] : [a, b < a ? a : b]
  const list = useMemo(() => pastOf(s, from, to, d as Div | 'all', boss ? undefined : who!), [s, from, to, d, who]), sum = (k: 'inn' | 'out') => list.reduce((n, x) => n + x[k], 0), day = list.find(x => x.day === open)
  return <Page title="History" tone={me.div} sub={boss ? 'Look back at any day. The records stay for at least three months.' : 'What you did on earlier days.'} right={<Csv name="history" head={boss ? ['Date', 'Money in', 'Money out', 'Steps'] : ['Date', 'Time', 'What happened', 'Reference']} rows={() => (boss ? list.map(x => [x.day, x.inn, x.out, x.log.length]) : list.flatMap(x => x.log.map(l => [x.day, hm(l.at), l.text, l.ref])))} />}>
    <div className="bar"><div className="filters"><Seg label="Which days" value={span} onChange={setSpan} items={[['7', '7 days'], ['30', '30 days'], ['month', 'This month'], ['own', 'Choose days']]} />{all && <Seg label="Company" value={d} onChange={setD} items={[['all', 'All'], ...DIVS.map(x => [x, DIV[x].short] as [string, string])]} />}</div></div>
    {span === 'own' && <div className="pair"><Field label="First day"><input type="date" name="from" value={a} max={s.day} onChange={e => e.target.value && setA(e.target.value)} /></Field><Field label="Last day"><input type="date" name="to" value={b} min={a} max={s.day} onChange={e => e.target.value && setB(e.target.value)} /></Field></div>}
    {boss && <><div className="stats three"><Stat label="Money in" value={br(sum('inn'))} /><Stat label="Money out" value={br(sum('out'))} /><Stat label="Steps by the staff" value={num(list.reduce((n, x) => n + x.log.length, 0))} /></div>
      <Card title="Money in, day by day"><Days list={list} from={from} to={to} color={d === 'all' ? 'var(--accent, var(--ink2))' : DIV[d as Div].color} go={setOpen} /></Card></>}
    <Card className="flush">{list.length ? <More list={list} n={10}>{shown => <ul className="rows">{shown.map(x => <li key={x.day}><button onClick={() => setOpen(x.day)}><span className="rmain"><b>{x.day === s.day ? 'Today' : long(x.day)}</b>{x.log.length > 0 && <small>{`${x.log.length} ${x.log.length === 1 ? 'step' : 'steps'}`}</small>}</span>{boss && <span className="rnum io"><span><ArrowDownLeft size={14} />{br(x.inn)}</span><span className="quiet"><ArrowUpRight size={14} />{br(x.out)}</span></span>}</button></li>)}</ul>}</More> : <Empty>Nothing happened on these days.</Empty>}</Card>
    {day && <OneDay x={day} money={boss} onClose={() => setOpen(null)} />}
  </Page>
}
/* One bar for each day. Touch a bar to read it, the list below opens the day. */
function Days({ list, from, to, color, go }: { list: Past[]; from: string; to: string; color: string; go: (d: string) => void }) {
  const by = new Map(list.map(x => [x.day, x.inn])), days: string[] = []; for (let t = noon(from).getTime(); dayKey(t) <= to && days.length < 124; t += DAY) days.push(dayKey(t))
  const max = Math.max(1, ...days.map(x => by.get(x) || 0)), [on, setOn] = useState<string | null>(null), top = on ?? days.reduce((a, x) => ((by.get(x) || 0) > (by.get(a) || 0) ? x : a), days[0])
  return <figure className="bars days"><figcaption><b>{br(by.get(top) || 0)}</b> {long(top)}{on ? '' : ', the best day'}</figcaption>
    <div className="plot" onMouseLeave={() => setOn(null)}>{days.map(x => <button type="button" key={x} tabIndex={-1} aria-hidden="true" className={'bar' + (x === top ? ' on' : '')} onMouseEnter={() => setOn(x)} onClick={() => (on === x || matchMedia('(hover: hover)').matches ? by.has(x) && go(x) : setOn(x))}><i style={{ height: `${Math.max(1.5, (by.get(x) || 0) / max * 100)}%`, ['--c' as any]: color }} /></button>)}</div><div className="dayax"><span>{long(days[0])}</span><span>{long(days[days.length - 1])}</span></div></figure>
}
function OneDay({ x, money, onClose }: { x: Past; money: boolean; onClose: () => void }) {
  const { s } = useApp(), [tab, setTab] = useState(money && x.money.length ? 'money' : 'steps'), M = [...x.money].sort((a, b) => b.at - a.at)
  return <Sheet title={x.day === s.day ? 'Today' : long(x.day)} onClose={onClose}>
    {money && <Seg label="Show" value={tab} onChange={setTab} items={[['money', 'Money', M.length], ['steps', 'Steps', x.log.length], ...(x.closes.length ? [['cash', 'Cash counted', x.closes.length] as [string, string, number]] : [])]} />}
    {tab === 'money' && (M.length ? <More list={M} n={10}>{shown => <ul className="plain">{shown.map((m, i) => <li key={i}><span><b>{m.text}</b><small>{DIV[m.div].short}</small></span><b className={m.dir === 'in' ? 'good' : ''}>{m.dir === 'in' ? '' : 'minus '}{birr(m.amount)}</b></li>)}</ul>}</More> : <Empty>No money moved.</Empty>)}
    {tab === 'steps' && (x.log.length ? <More list={x.log} n={12}>{shown => <ul className="logl">{shown.map((l, i) => <li key={i}><time>{hm(l.at)}</time><span>{money && <b>{role(l.role).title}</b>} {l.text}</span></li>)}</ul>}</More> : <Empty>No steps on this day.</Empty>)}
    {tab === 'cash' && <ul className="plain">{x.closes.map(c => <li key={c.loc}><span><b>{TILLS[c.loc].name}</b>{c.reason && <small>{c.reason}</small>}</span><b>{birr(c.counted)}</b></li>)}</ul>}
  </Sheet>
}
