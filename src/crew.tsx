import { useState } from 'react'
import { ArrowDown, ArrowUp, Check, Plus } from 'lucide-react'
import { Receive } from './trading'
import { Csv } from './csv'
import { birr, CHECK_FROM, CHECK_LATE, date, DAY, dayKey, hm, lastCheck, mState, num, role, sku, TEAMS, USE, wage } from './rules'
import { useApp } from './store'
import { More, Card, Empty, Field, Meter, Num, Page, Pick, Sheet, Stat, Tag } from './ui'
import { Step } from './work'
import type { Move } from './types'

/* ---------- The timekeeper: one touch for each person ---------- */
export function Attendance() {
  const { s, who, run } = useApp(), can = who === 'timekeeper' && !s.sheet, [neu, setNeu] = useState(false), M = s.marks, left = s.crew.filter(w => !M[w.id]), here = s.crew.filter(w => M[w.id]?.d > 0).length, sum = s.crew.reduce((a, w) => a + wage(w.rate, M[w.id]), 0)
  const mark = (id: string, d: number, ot = 0) => run({ t: 'mark', marks: { [id]: { d, ot } } })
  return <Page tone="construction" title="Attendance" sub="Day workers on the Hayahulet tower." right={<>{<Csv name="attendance" head={['Number', 'Name', 'Work', 'Team', 'Day', 'Extra hours', 'Day pay', 'Pay today']} rows={() => s.crew.map(w => [w.id, w.name, w.trade, w.team, M[w.id]?.d, M[w.id]?.ot, w.rate, wage(w.rate, M[w.id])])} />}{can && <button className="btn" onClick={() => setNeu(true)}><Plus size={16} />New worker</button>}</>}>
    <div className="stats"><Stat label="On the site today" value={`${here} of ${s.crew.length}`} note={left.length ? `${left.length} not marked yet` : 'Everybody is marked'} /><Stat label="Day wages" value={birr(sum)} /></div>
    {s.sheet ? <p className="clear"><Check size={18} />Sent at {hm(s.sheet.at)}. The accountant has {birr(s.sheet.amount)} to check.</p> : can && left.length > 0 && <div className="acts"><button className="btn main" onClick={() => run({ t: 'mark', marks: Object.fromEntries(left.map(w => [w.id, { d: 1, ot: 0 }])) }, `${left.length} people marked as here.`)}>{left.length === s.crew.length ? 'Everybody is here' : 'The others are all here'}</button><span className="quiet">Then change only the few who are not.</span></div>}
    {TEAMS.map(t => { const list = s.crew.filter(w => w.team === t); return list.length > 0 && <Card key={t} title={t} note={`${list.filter(w => M[w.id]?.d > 0).length} of ${list.length} here`}><ul className="crew">{list.map(w => { const m = M[w.id]; return <li key={w.id}><span><b>{w.name}</b><small>{w.trade}, {num(w.rate)} birr a day</small></span>
      <div className="tri" role="group" aria-label={w.name}>{([[1, 'Full'], [0.5, 'Half'], [0, 'Absent']] as const).map(([d, x]) => <button key={d} disabled={!can} aria-pressed={m?.d === d} className={d === 0 ? 'off' : ''} onClick={() => mark(w.id, d)}>{x}</button>)}</div>
      <div className="extra">{m?.d === 1 && (can || m.ot > 0) ? can ? <><small>Extra hours</small><Step label={`Extra hours, ${w.name}`} n={m.ot} max={4} set={n => mark(w.id, 1, n)} /></> : <small>{m.ot} extra hours</small> : null}</div></li> })}</ul></Card> })}
    {can && <div className="sendbar"><span>{left.length ? `${left.length} people still to mark` : `${birr(sum)} for ${here} people`}</span><button className="btn main" disabled={left.length > 0} onClick={() => run({ t: 'sheetSend' }, 'Sent to the accountant.')}>Send today</button></div>}
    {neu && <NewWorker onClose={() => setNeu(false)} />}
  </Page>
}
function NewWorker({ onClose }: { onClose: () => void }) {
  const { run } = useApp(), [name, setN] = useState(''), [trade, setT] = useState(''), [team, setTeam] = useState(TEAMS[3]), [rate, setR] = useState<number | ''>(450)
  return <Sheet title="New worker" onClose={onClose}><Field label="Full name"><input value={name} maxLength={60} onChange={e => setN(e.target.value)} /></Field><Field label="Work"><input value={trade} maxLength={40} placeholder="Helper" onChange={e => setT(e.target.value)} /></Field><Field label="Team"><Pick label="Team" value={team} onChange={setTeam} items={TEAMS.map(x => [x, x])} /></Field><Field label="Day pay, birr"><Num value={rate} min={1} onChange={setR} /></Field><button className="btn main" onClick={() => { if (run({ t: 'crewAdd', name, trade, team, rate: Number(rate) }, `${name.trim()} is on the list.`)) onClose() }}>Add to the list</button></Sheet>
}

/* ---------- The site storekeeper: in, out, count ---------- */
export function SiteStore() {
  const { s, who } = useApp(), can = who === 'site_store', [get, setGet] = useState<Move | null>(null), [out, setOut] = useState<string | null>(null), [cnt, setCnt] = useState<string | null>(null), come = s.moves.filter(m => m.to === 'site' && m.status === 'dispatched'), items = Object.keys(s.site), max = Math.max(...Object.values(s.site), 1)
  return <Page tone="construction" title="Site store" sub="What came in, what went out and what is left on the site." right={can && <button className="btn main" onClick={() => setOut(items[0])}>Give out materials</button>}>
    {come.length > 0 && <section className="turn"><h2>At the gate <em>{come.length}</em></h2><ul>{come.map(m => <li key={m.id}><button disabled={!can} onClick={() => setGet(m)}><span><b>{m.id}, {m.place}</b><small>{m.lines.map(l => `${num(l.qty)} ${sku(s, l.sku).name}`).join('; ')}</small></span>{can && <i>Count and receive</i>}</button></li>)}</ul></section>}
    <div className="two"><Card title="In the store" right={<Csv name="site-store" head={['Item', 'Left', 'Unit']} rows={() => items.map(k => [sku(s, k).name, s.site[k], sku(s, k).unit])} />}><ul className="plain">{items.map(k => <li key={k}><span><b>{sku(s, k).name}</b><Meter value={s.site[k] / max} label={`${num(s.site[k])} left`} /></span><b>{num(s.site[k])}</b>{can && <button className="btn sm" onClick={() => setCnt(k)}>Count</button>}</li>)}</ul></Card>
      <Card title="Movements" right={<Csv name="site-movements" head={['Date', 'Time', 'Number', 'Item', 'Quantity', 'Team', 'Where or why']} rows={() => s.issues.map(x => [dayKey(x.at), hm(x.at), x.id, sku(s, x.sku).name, x.kind === 'out' ? -x.qty : x.qty, x.to, x.place])} />}><More list={s.issues} n={6}>{shown => <ul className="plain">{shown.map(x => <li key={x.id}><span><b>{sku(s, x.sku).name}</b><small>{x.kind === 'out' ? `${x.to}, ${x.place}` : `Count. ${x.place}`}</small></span><span className="quiet">{date(x.at)}</span><b>{x.kind === 'out' ? 'minus ' : x.qty > 0 ? 'plus ' : x.qty < 0 ? 'minus ' : ''}{num(Math.abs(x.qty))}</b></li>)}</ul>}</More></Card></div>
    {get && <Receive m={get} onClose={() => setGet(null)} />}{out && <GiveOut first={out} onClose={() => setOut(null)} />}{cnt && <CountSite k={cnt} onClose={() => setCnt(null)} />}
  </Page>
}
function GiveOut({ first, onClose }: { first: string; onClose: () => void }) {
  const { s, run } = useApp(), [k, setK] = useState(first), [n, setN] = useState<number | ''>(''), [to, setTo] = useState(TEAMS[2]), [place, setP] = useState('')
  return <Sheet title="Give out materials" onClose={onClose}><Field label="Item" hint={`${num(s.site[k])} in the store`}><Pick label="Item" value={k} onChange={setK} items={Object.keys(s.site).map(x => [x, sku(s, x).name])} /></Field><Field label="Quantity"><Num value={n} min={1} onChange={setN} /></Field><Field label="Team"><Pick label="Team" value={to} onChange={setTo} items={TEAMS.map(x => [x, x])} /></Field><Field label="Where it will be used"><input value={place} maxLength={60} placeholder="Floor or area" onChange={e => setP(e.target.value)} /></Field><button className="btn main" onClick={() => { if (run({ t: 'siteOut', sku: k, qty: Number(n), to, place }, 'Given out and taken off the store.')) onClose() }}>Give out</button></Sheet>
}
function CountSite({ k, onClose }: { k: string; onClose: () => void }) {
  const { s, run } = useApp(), [n, setN] = useState<number | ''>(''), [why, setW] = useState(''), off = n === '' ? 0 : n - s.site[k]
  return <Sheet title={`Count ${sku(s, k).name}`} onClose={onClose}><Field label="Counted on the shelf"><Num value={n} onChange={setN} /></Field>{off !== 0 && <><p className="match no">{num(Math.abs(off))} {off > 0 ? 'more than the record' : 'less than the record'}</p><Field label="Why it is different"><input value={why} maxLength={80} onChange={e => setW(e.target.value)} /></Field></>}<button className="btn main" disabled={n === ''} onClick={() => { if (run({ t: 'siteCount', sku: k, count: Number(n), why }, 'The count is saved.')) onClose() }}>Save the count</button></Sheet>
}

/* ---------- The trainer: who is due, and did they move forward ---------- */
export function Coach() {
  const { s, who, run } = useApp(), me = role(who!).person.split(' ')[0], [id, setId] = useState<string | null>(null), rows = s.coached.map(k => ({ m: s.members.find(x => x.id === k)!, c: lastCheck(s, k) })).filter(x => x.m).map(x => ({ ...x, d: x.c ? Math.floor((s.now - x.c.at) / DAY) : 999 })).sort((a, b) => b.d - a.d), due = rows.filter(x => x.d >= CHECK_FROM), ok = rows.filter(x => x.d < CHECK_FROM), cls = s.classes.filter(c => c.trainer === me)
  const list = (l: typeof rows) => <More list={l} n={6}>{shown => <ul className="rows">{shown.map(x => <li key={x.m.id}><button onClick={() => setId(x.m.id)}><span className="rmain"><b>{x.m.name}</b><small>{x.m.plan}{mState(s, x.m) === 'expiring' ? `, plan ends ${date(x.m.end)}` : ''}</small></span><span className="rtag"><Tag k={x.d > CHECK_LATE ? 'bad' : x.d >= CHECK_FROM ? 'warn' : 'good'}>{x.d === 0 ? 'Checked today' : `${x.d} days ago`}</Tag></span></button></li>)}</ul>}</More>
  return <Page tone="fitness" title="My members" sub="Each member is checked again every four to six weeks." right={<Csv name="check-ups" head={['Member', 'Date', 'Weight, kg', 'Waist, cm', 'Push ups']} rows={() => s.checkups.map(c => [s.members.find(m => m.id === c.member)?.name, dayKey(c.at), c.weight, c.waist, c.push])} />}>
    <div className="stats"><Stat label="Check ups due" value={due.length} note={`${rows.length} members train with you`} /><Stat label="Classes today" value={cls.length} /></div>
    <div className="two"><Card title="Due now" className="flush">{due.length ? list(due) : <Empty>Everybody was checked in time.</Empty>}</Card>
      <div className="col"><Card title="My classes today">{cls.length ? <ul className="plain">{cls.map(c => <li key={c.id}><span><b>{hm(c.start)} {c.name}</b><small>{c.booked} booked</small></span>{c.start > s.now ? <Tag k="info">Later</Tag> : <Came key={c.id + c.came} n={c.came ?? c.booked} max={c.booked} saved={c.came !== undefined} save={n => run({ t: 'classCame', id: c.id, came: n }, 'The count is saved.')} />}</li>)}</ul> : <Empty>No class today.</Empty>}</Card>
        <Card title="In good time" className="flush">{list(ok)}</Card></div></div>
    {id && <CheckUp key={id} id={id} onClose={() => setId(null)} />}
  </Page>
}
function Came({ n, max, saved, save }: { n: number; max: number; saved: boolean; save: (n: number) => void }) { const [v, set] = useState(n); return <span className="acts"><Step label="People who came" n={v} max={max} set={set} />{saved && v === n ? <Tag k="good">Counted</Tag> : <button className="btn sm" onClick={() => save(v)}>Save</button>}</span> }
const KIND: ['weight' | 'waist' | 'push', string, number][] = [['weight', 'Weight, kg', 0.1], ['waist', 'Waist, cm', 0.5], ['push', 'Push ups', 1]]
function CheckUp({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, run } = useApp(), m = s.members.find(x => x.id === id)!, old = s.checkups.filter(c => c.member === id).sort((a, b) => b.at - a.at), last = old[0], [v, set] = useState<Record<string, number | ''>>({ weight: '', waist: '', push: '' }), fresh = last && s.now - last.at < 7 * DAY
  return <Sheet title={m.name} onClose={onClose}><p className="quiet">{m.plan} plan, {m.visits} visits</p>
    {!fresh && <div className="decide"><h3>New check up</h3>{KIND.map(([k, x, st]) => { const d = last && v[k] !== '' ? Math.round((Number(v[k]) - last[k]) * 10) / 10 : 0; return <Field key={k} label={x} hint={last && <>Last time {last[k]}{d !== 0 && <b className="delta">{d > 0 ? <ArrowUp size={13} /> : <ArrowDown size={13} />}{Math.abs(d)}</b>}</>}><Num value={v[k]} step={st} onChange={n => set({ ...v, [k]: n })} /></Field> })}<button className="btn main" onClick={() => { if (run({ t: 'checkup', member: id, ...Object.fromEntries(KIND.map(([k]) => [k, v[k] === '' ? NaN : v[k]])) }, `${m.name} is checked.`)) onClose() }}>Save the check up</button></div>}
    <h3>Before</h3><table className="tbl"><thead><tr><th>Date</th>{KIND.map(k => <th key={k[0]} className="n">{k[1]}</th>)}</tr></thead><tbody>{old.map(c => <tr key={c.id}><th>{date(c.at)}</th>{KIND.map(([k]) => <td key={k} className="n">{Math.round(c[k] * 10) / 10}</td>)}</tr>)}</tbody></table><p className="quiet">Only the trainers see these numbers.</p></Sheet>
}

/* ---------- The therapist: one client at a time ---------- */
export function Room() {
  const { s, who, run } = useApp(), me = role(who!).person.split(' ')[0], day = s.bookings.filter(b => b.therapist === me && dayKey(b.start) === s.day && b.status !== 'noshow').sort((a, b) => a.start - b.start), now = day.find(b => b.status === 'arrived' && !b.ready), next = day.find(b => b.status === 'booked'), b = now || next, [used, setU] = useState<Record<string, number>>({}), [note, setN] = useState('')
  const use = b ? USE[b.service] : {}, val = (k: string) => used[k] ?? use[k], finished = (x: typeof day[0]) => x.status === 'done' || !!x.ready
  return <Page tone="fitness" title="My treatments" sub={`${day.filter(finished).length} of ${day.length} finished today.`}>
    <div className="two">{b ? <section className="one"><p>{now ? 'With you now' : `Next, at ${hm(b.start)}`}</p><div><h2>{b.client}</h2><p>{b.service}, {b.room}</p></div>
      {now ? <><ul className="uses">{Object.keys(use).map(k => { const x = s.supplies.find(v => v.id === k)!; return <li key={k}><span>{x.name}<small>{x.unit}</small></span><Step label={x.name} n={val(k)} max={500} by={x.unit === 'pieces' ? 1 : 10} set={n => setU({ ...used, [k]: n })} /></li> })}</ul><label className="field"><span>What this client likes</span><input value={note} maxLength={120} placeholder="Firm pressure, warm room" onChange={e => setN(e.target.value)} /><small>No health details here.</small></label><div className="acts"><button className="btn main" onClick={() => { if (run({ t: 'treated', id: b.id, used: Object.fromEntries(Object.keys(use).map(k => [k, val(k)])), note }, 'Finished. The desk takes the payment.')) { setU({}); setN('') } }}>Treatment finished</button></div></> : <p>The desk tells you here when the client arrives.</p>}</section> : <section className="one done"><h2>No more clients today</h2><p>New bookings appear here by themselves.</p></section>}
      <div className="col"><Card title="My day">{day.length ? <ul className="plain">{day.map(x => <li key={x.id}><span><b>{hm(x.start)} {x.client}</b><small>{x.service}, {x.room}{x.note ? `. ${x.note}` : ''}</small></span><Tag k={finished(x) ? 'good' : x.status === 'arrived' ? 'warn' : 'info'}>{finished(x) ? 'Finished' : x.status === 'arrived' ? 'In treatment' : 'Booked'}</Tag></li>)}</ul> : <Empty>No client is booked with you today.</Empty>}</Card>
        <Card title="Products" note="They go down by themselves after each treatment." right={<Csv name="spa-products" head={['Product', 'Left', 'Unit', 'Safe level']} rows={() => s.supplies.map(x => [x.name, x.left, x.unit, x.min])} />}><ul className="plain">{s.supplies.map(x => <li key={x.id}><span><b>{x.name}</b><small>{num(x.left)} {x.unit}</small></span>{x.left < x.min ? <Tag k="warn">Order soon</Tag> : <Tag k="good">Enough</Tag>}</li>)}</ul></Card></div></div>
  </Page>
}
