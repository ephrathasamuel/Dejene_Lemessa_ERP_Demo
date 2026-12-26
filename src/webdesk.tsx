import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Phone } from 'lucide-react'
import { date, hm, num, role, sku } from './rules'
import { useApp } from './store'
import { Card, Empty, Field, KV, More, Sheet, Tag } from './ui'
import { FLOORS, LEAD } from './web'
import type { Lead, State } from './types'

const about = (s: State, l: Lead) => l.kind === 'quote' ? l.lines!.map(x => `${num(x.qty)} ${sku(s, x.sku).name}`).join('; ') : l.kind === 'home' ? `${l.beds} ${l.beds === 1 ? 'bedroom' : 'bedrooms'}, ${FLOORS.find(f => f[0] === l.floor)![1]}` : `${l.plan} plan`
/* What visitors asked on the public website, at the desk that answers. */
export function WebDesk({ kind, start, label, always }: { kind: Lead['kind']; start?: (l: Lead) => void; label?: string; always?: boolean }) {
  const { s, who, run } = useApp(), [at, set] = useState<string | null>(null), [text, setText] = useState(''), loc = useLocation(), box = useRef<HTMLDivElement>(null), L = LEAD[kind], all = s.leads.filter(l => l.kind === kind), open = all.filter(l => l.status === 'new'), l = all.find(x => x.id === at), desk = L.desk.includes(who!)
  /* "Answer" in the list of tasks leads here, also from the same page. */
  useEffect(() => { if (loc.search.includes('web')) box.current?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }, [loc.key])
  if (!L.see.includes(who!) || (!always && !open.length)) return null
  const shut = () => { set(null); setText('') }
  return <><div ref={box}><Card title="From the website" note={always ? 'Visitors ask without an account. Call them, then write the proforma from the same list.' : undefined} right={open.length > 0 && <Tag k="info">{open.length} new</Tag>} className="flush">{all.length ? <More list={always ? all : open} n={always ? 8 : 3}>{x => <ul className="rows">{x.map(v => <li key={v.id}><button onClick={() => set(v.id)}><span className="rmain"><b>{v.name}</b><small>{about(s, v)}</small></span><span className="rnum"><small>{date(v.at)} {hm(v.at)}</small></span><span className="rtag"><Tag k={v.status === 'new' ? 'info' : 'good'}>{v.status === 'new' ? 'New' : 'Answered'}</Tag></span></button></li>)}</ul>}</More> : <Empty>No request from the website yet.</Empty>}</Card></div>
    {l && <Sheet title={l.name} onClose={shut}><div className="rtop"><div><span className="quiet">{L.name}, {l.id}</span><p>{date(l.at)} {hm(l.at)}</p></div><a className="btn" href={'tel:' + l.phone}><Phone size={16} />{l.phone}</a></div>
      {l.kind === 'quote' ? <KV rows={l.lines!.map(x => [sku(s, x.sku).name, `${num(x.qty)} ${sku(s, x.sku).unit}`] as [string, string])} /> : <KV rows={l.kind === 'home' ? [['Bedrooms', String(l.beds)], ['Floor', FLOORS.find(f => f[0] === l.floor)![1]], ['Wants to visit', l.visit ? 'Yes' : 'Not yet']] : [['Plan', l.plan!]]} />}
      {l.note && <p className="said">{l.note}</p>}
      {l.status === 'done' ? <p className="quiet">{l.answer}. {role(l.by!).title}, {date(l.done!)}</p> : desk ? <div className="decide">{start && <button className="btn main" onClick={() => { shut(); start(l) }}>{label}</button>}<Field label={start ? 'Or close it with a note' : 'What did you agree?'}><input value={text} maxLength={120} onChange={e => setText(e.target.value)} /></Field><button className={start ? 'btn' : 'btn main'} disabled={text.trim().length < 4} onClick={() => { if (run({ t: 'leadDone', id: l.id, answer: text }, 'Saved.')) shut() }}>Mark as answered</button></div> : <p className="quiet">Waiting for the {role(L.desk[0]).title}.</p>}</Sheet>}</>
}
