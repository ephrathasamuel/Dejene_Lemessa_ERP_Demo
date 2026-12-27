import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Plus, Search, X } from 'lucide-react'
import { t } from './i18n/t'
import { LangSwitch } from './lang'
import { num, PLANS } from './rules'
import { useApp } from './store'
import { ThemeSwitch } from './theme'
import { Field, Logo, Num, Pick, Seg, Sheet } from './ui'
import { FLOORS } from './web'
import type { Lead } from './types'

/* The pages for visitors. No price list, no stock and no name of a home owner leaves the companies here. */
export const Shot = ({ k }: { k: string }) => <img src={`./photos/${k}.webp`} alt="" loading="lazy" decoding="async" />
/* Goods without a free photo of the right kind are drawn, so nobody sees copper where the shop sells plastic. */
const ENDS = [[62, 140, 30], [130, 140, 30], [198, 140, 30], [96, 82, 30], [164, 82, 30]]
function Draw({ k }: { k: string }) {
  const c = { ppr: ['#3f9b74', '#2f7d5c', '#d9eee4'], waste: ['#a9b3b8', '#89949a', '#eef1f2'], hdpe: ['#56636a', '#3c474d', '#c9d0d3'], fittings: ['#3f9b74', '#2f7d5c', '#d9eee4'], proof: ['#e8ecec', '#c3cccd', '#4b80b5'] }[k]!
  return <svg className="draw" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    {k === 'fittings' ? <g fill="none" strokeLinecap="butt"><path d="M52 158V104a36 36 0 0 1 36-36h42" stroke={c[0]} strokeWidth="40" /><path d="M32 158h40M130 48v40" stroke={c[1]} strokeWidth="14" /><path d="M176 112h112M232 112v52" stroke={c[0]} strokeWidth="40" /><path d="M176 92v40M288 92v40M212 164h40" stroke={c[1]} strokeWidth="14" /></g>
      : k === 'proof' ? <g><path d="M112 66h96l-9 104a8 8 0 0 1-8 7h-62a8 8 0 0 1-8-7z" fill={c[0]} /><path d="M116 104h88l-4 44h-80z" fill={c[2]} /><rect x="105" y="54" width="110" height="16" rx="6" fill={c[1]} /><path d="M116 54a44 34 0 0 1 88 0" fill="none" stroke={c[1]} strokeWidth="4" /></g>
        : <g>{ENDS.map(([x, y, r]) => <g key={`${x} ${y}`}><path d={`M${x} ${y - r}l60 -26a${r} ${r} 0 0 1 0 ${r * 2}l-60 26z`} fill={c[1]} /><circle cx={x} cy={y} r={r} fill={c[0]} /><circle cx={x} cy={y} r={r * (k === 'waste' ? .84 : .62)} fill={c[2]} /></g>)}</g>}</svg>
}
/* A plain floor plan: living side, kitchen, bath and one to three bedrooms. */
function Plan({ n }: { n: number }) {
  const w = 92 + n * 44, x = (260 - w) / 2, b = (w - 66) / n
  return <svg className="draw" viewBox="0 0 260 170" aria-hidden="true"><rect x={x} y="22" width={w} height="126" rx="3" fill="var(--card)" stroke="var(--d)" strokeWidth="4" /><g fill="none" stroke="var(--d)" strokeWidth="3"><path d={`M${x} 88h${w * .34}M${x + w * .34 + 20} 88H${x + w}`} /><path d={`M${x + w - 66} 22v20M${x + w - 66} 62v26`} />{Array.from({ length: n - 1 }, (_, i) => <path key={i} d={`M${x + b * (i + 1)} 22v66`} />)}<path d={`M${x + w * .64} 148v-34`} /></g>
    <g fill="var(--dt)">{Array.from({ length: n }, (_, i) => <rect key={i} x={x + b * i + 9} y="30" width={Math.min(30, b - 18)} height="36" rx="4" />)}<rect x={x + w - 56} y="30" width="44" height="17" rx="8" /><rect x={x + 12} y="122" width={w * .32} height="17" rx="5" /><rect x={x + w * .64 + 10} y="130" width={w * .36 - 20} height="11" rx="2" /></g></svg>
}
function Site({ tone, title, lead, children }: { tone: string; title: string; lead: string; children: ReactNode }) {
  useEffect(() => { window.scrollTo(0, 0) }, [])
  return <div className={'site pub t-' + tone}><header className="nav"><Link to="/" className="brand"><b>Dejene Lemessa</b><span>Trading PLC and Sister Companies</span></Link>
    <nav aria-label="Companies">{([['trading', '/catalogue', 'Products'], ['construction', '/apartments', 'Homes'], ['fitness', '/membership', 'Gym and spa']] as const).map(([k, to, n]) => <Link key={k} to={to} aria-current={k === tone ? 'page' : undefined}>{n}</Link>)}</nav>
    <div className="tools"><LangSwitch /><ThemeSwitch /><Link className="btn main" to="/login">Sign in</Link></div></header>
    <main><Link to="/" className="back"><ArrowLeft size={17} />Back</Link><Logo d={tone} /><h1>{title}</h1><p className="lead">{lead}</p>{children}</main>
    <footer className="foot"><span>Demonstration. Golden Palace and No.1 pictures are their own, apart from the waiting area, which is a sample. Product photos and drawings are samples.</span><Link to="/about" className="lnk">What is sample and what is confirmed</Link></footer></div>
}
/* Name and phone, the same on every form. The parts above it differ. */
function Ask({ kind, data, send, ready = true, who, onSent }: { kind: Lead['kind']; data: Record<string, unknown>; send: string; ready?: boolean; who: string; onSent?: () => void }) {
  const { ask } = useApp(), [name, setName] = useState(''), [phone, setPhone] = useState(''), [note, setNote] = useState(''), [web, setWeb] = useState(''), [bad, setBad] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false)
  if (ok) return <div className="sent" role="status"><i><Check size={26} /></i><h2>Thank you, {name.trim().split(' ')[0]}</h2><p>{who} will call you on <b translate="no">{phone}</b>.</p><p className="quiet">Your number is {ok}.</p></div>
  return <form onSubmit={async e => { e.preventDefault(); if (busy) return; setBusy(true); setBad(''); const r = await ask({ kind, name, phone, note, website: web, ...data }); setBusy(false); if (r.id) { setOk(r.id); onSent?.() } else setBad(r.error || 'Try again.') }}>
    <Field label="Your name"><input name="name" autoComplete="name" maxLength={80} value={name} onChange={e => setName(e.target.value)} /></Field><Field label="Phone"><input name="phone" type="tel" autoComplete="tel" placeholder="0911000000" maxLength={20} value={phone} onChange={e => setPhone(e.target.value)} /></Field>
    <Field label="Anything we should know"><textarea name="note" rows={2} maxLength={300} value={note} onChange={e => setNote(e.target.value)} /></Field>
    <input className="hp" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={web} onChange={e => setWeb(e.target.value)} />
    {bad && <p className="note bad" role="alert">{bad}</p>}<button className="btn main big" disabled={busy || !ready}>{busy ? 'Sending' : send}</button></form>
}

/* ---------- Products ---------- */
interface Fam { name: string; cat: string; photo: string; draw?: boolean; line: string; items: [string, string][] }
const FAM: Fam[] = [
  { name: 'PPR water pipe', cat: 'Pipes', draw: true, photo: 'ppr', line: 'For hot and cold water. PN20, in 4 m lengths.', items: [['PPR20', '20 mm'], ['PPR25', '25 mm'], ['PPR32', '32 mm']] },
  { name: 'UPVC waste pipe', cat: 'Pipes', draw: true, photo: 'waste', line: 'For sinks, toilets and drains. In 6 m lengths.', items: [['UPVC50', '50 mm'], ['UPVC110', '110 mm']] },
  { name: 'HDPE pipe', cat: 'Pipes', draw: true, photo: 'hdpe', line: 'For the line from the street to the tank. PN10.', items: [['HDPE63', '63 mm']] },
  { name: 'PPR fittings, 25 mm', cat: 'Fittings', draw: true, photo: 'fittings', line: 'To turn a line or to split it.', items: [['ELB25', 'Elbow'], ['TEE25', 'Tee']] },
  { name: 'Toilet set', cat: 'Sanitary ware', photo: 'toilet', line: 'Close coupled, with tank and seat.', items: [['WC01', 'One set']] },
  { name: 'Wash basin', cat: 'Sanitary ware', photo: 'basin', line: 'With its pedestal.', items: [['BAS01', 'One set']] },
  { name: 'Bathtub', cat: 'Sanitary ware', photo: 'tub', line: 'Acrylic, 170 cm.', items: [['BTH01', '170 cm']] },
  { name: 'Bathroom suite', cat: 'Sanitary ware', photo: 'suite', line: 'Five pieces that belong together.', items: [['SUI01', 'Five pieces']] },
  { name: 'Basin mixer', cat: 'Taps and showers', photo: 'tap', line: 'Chrome, one handle.', items: [['MIX01', 'Chrome']] },
  { name: 'Shower set', cat: 'Taps and showers', photo: 'shower', line: 'Hand shower with rail.', items: [['SHW01', 'With rail']] },
  { name: 'Ceramic tiles', cat: 'Tiles', photo: 'tiles', line: 'Ask for enough from one lot, so the colour stays the same.', items: [['TIL60', 'Floor, 60 x 60 cm'], ['TIL30', 'Wall, 30 x 60 cm']] },
  { name: 'Waterproofing', cat: 'Waterproofing', draw: true, photo: 'proof', line: 'Under the tiles and on the roof.', items: [['WPR20', '20 kg bucket']] },
]
export const CATS = [...new Set(FAM.map(f => f.cat))]
const label = (id: string) => { const f = FAM.find(x => x.items.some(i => i[0] === id))!; return [f.name, f.items.find(i => i[0] === id)![1]] }
function Product({ f, has, add }: { f: Fam; has: (id: string) => number; add: (id: string, n: number) => void }) {
  const { s } = useApp(), [id, setId] = useState(f.items[0][0]), [n, setN] = useState<number | ''>(''), k = s.skus.find(x => x.id === id), q = Math.floor(Number(n)) || 0
  return <article className="prod">{f.draw ? <Draw k={f.photo} /> : <Shot k={f.photo} />}<div><small>{f.cat}</small><h2>{f.name}</h2><p>{f.line}</p>
    {f.items.length > 1 ? <div className="chips" role="group" aria-label="Size">{f.items.map(([i, x]) => <button type="button" key={i} aria-pressed={i === id} onClick={() => setId(i)}>{x}</button>)}</div> : <div className="chips"><span>{f.items[0][1]}</span></div>}
    <div className="pqty"><Num aria-label={`Quantity ${f.name}`} value={n} min={1} placeholder="0" onChange={setN} /><span>{k?.unit}</span><button type="button" className="btn" disabled={q < 1} onClick={() => { add(id, q); setN('') }}><Plus size={16} />Add</button></div>{f.items.some(i => has(i[0])) && <p className="inlist"><Check size={15} />In your list</p>}</div></article>
}
export function Catalogue() {
  const { s } = useApp(), [q, setQ] = useSearchParams(), cat = CATS.includes(q.get('c') || '') ? q.get('c')! : 'all', [f, setF] = useState(''), [L, setL] = useState<Record<string, number>>({}), [open, setOpen] = useState(false), [gone, setGone] = useState(false), ids = Object.keys(L), w = f.trim().toLowerCase()
  const list = useMemo(() => FAM.filter(x => (cat === 'all' || x.cat === cat) && (!w || [x.name, x.cat, x.line, ...x.items.flat()].some(v => v.toLowerCase().includes(w) || t(v).toLowerCase().includes(w)))), [cat, w])
  return <Site tone="trading" title="Products" lead="Choose what you need. The showroom answers with a price and a delivery day.">
    <div className="pfind"><div className="find"><Search size={17} /><input aria-label="Search products" placeholder="Pipe, tap, tile or a size" value={f} onChange={e => setF(e.target.value)} /></div><Seg label="Kind" value={cat} onChange={v => setQ(v === 'all' ? {} : { c: v }, { replace: true })} items={[['all', 'All'], ...CATS.map(c => [c, c] as [string, string])]} /></div>
    {list.length ? <div className="prods">{list.map(x => <Product key={x.name} f={x} has={i => L[i] || 0} add={(i, n) => setL({ ...L, [i]: Math.min(100_000, (L[i] || 0) + n) })} />)}</div> : <div className="nothing"><p>Nothing matches. Try another word, or call the showroom.</p><button className="btn" onClick={() => { setF(''); setQ({}, { replace: true }) }}>Show everything</button></div>}
    {ids.length > 0 && <div className="basket"><span><b>{ids.length}</b> {ids.length === 1 ? 'product in your list' : 'products in your list'}</span><button className="btn main" onClick={() => setOpen(true)}>Ask for a quotation<ArrowRight size={17} /></button></div>}
    {open && <Sheet title="Ask for a quotation" onClose={() => { setOpen(false); if (gone) { setL({}); setGone(false) } }}>{!gone && <ul className="pickl">{ids.map(i => <li key={i}><span><b>{label(i)[0]}</b><small>{label(i)[1]}</small></span><Num aria-label={`Quantity ${i}`} value={L[i]} min={1} onChange={n => setL({ ...L, [i]: Math.floor(Number(n)) || 0 })} /><small>{s.skus.find(x => x.id === i)?.unit}</small><button type="button" className="icon" aria-label="Remove" onClick={() => { const x = { ...L }; delete x[i]; setL(x); if (!Object.keys(x).length) setOpen(false) }}><X size={16} /></button></li>)}</ul>}<Ask kind="quote" data={{ lines: ids.map(i => ({ sku: i, qty: L[i] })) }} ready={ids.every(i => L[i] > 0)} send="Send the request" who="The showroom" onSent={() => setGone(true)} /></Sheet>}
  </Site>
}

/* ---------- Homes ---------- */
const HOMES: [number, string, string][] = [[1, '1 bedroom', 'from 86 m²'], [2, '2 bedrooms', 'Ask for the size'], [3, '3 bedrooms', 'up to 165 m²']]
export function Apartments() {
  const [beds, setBeds] = useState(1), [floor, setFloor] = useState('any'), [visit, setVisit] = useState(true)
  return <Site tone="construction" title="Homes at Golden Palace" lead="187 homes above Hayahulet, on floors 11 to 27. 102 were available on 24 December 2026.">
    <div className="shots">{[['tower', 'The building'], ['waiting', 'Waiting area, sample picture'], ['parking', 'Parking below']].map(([k, n]) => <figure key={k}><Shot k={k} /><figcaption>{n}</figcaption></figure>)}</div>
    <div className="pform"><div><h2>Which home fits you?</h2><div className="choose">{HOMES.map(([n, x, m]) => <button type="button" key={n} aria-pressed={beds === n} onClick={() => setBeds(n)}><Plan n={n} /><b>{x}</b><small>{m}</small></button>)}</div>
      <dl className="big3"><div><dt>To reserve</dt><dd>5%</dd></div><div><dt>At contract</dt><dd>25%</dd></div><div><dt>The rest</dt><dd>By stage</dd></div></dl><p className="quiet">You pay as the building grows. The payment plan and the drawings are samples until the company confirms them.</p></div>
      <aside className="card"><h2>Ask about a home</h2><Field label="Floor"><Pick label="Floor" value={floor} onChange={setFloor} items={FLOORS} /></Field><label className="check"><input type="checkbox" checked={visit} onChange={e => setVisit(e.target.checked)} />I want to visit the building</label><Ask kind="home" data={{ beds, floor, visit }} send="Send the enquiry" who="The sales team" /></aside></div>
  </Site>
}

/* ---------- Gym and spa ---------- */
export function Membership() {
  const [plan, setPlan] = useState('Monthly')
  return <Site tone="fitness" title="Join No.1 Fitness and Spa" lead="Choose a plan now and pay at the desk on your first visit. In Semit 72.">
    <div className="shots">{[['reception', 'Reception'], ['gym', 'Gym'], ['spa', 'Spa']].map(([k, n]) => <figure key={k}><Shot k={k} /><figcaption>{n}</figcaption></figure>)}</div>
    <div className="pform"><div><h2>Choose a plan</h2><div className="plans" role="group" aria-label="Plan">{Object.entries(PLANS).map(([k, p]) => <button type="button" key={k} aria-pressed={plan === k} onClick={() => setPlan(k)}><i /><span><b>{k}</b><small>{p.days} days</small></span><strong>{num(p.price)} birr</strong></button>)}</div><p className="quiet">Sample prices. The desk confirms the price before you pay.</p></div>
      <aside className="card"><h2>Register</h2><p className="quiet">{plan}, {num(PLANS[plan].price)} birr</p><Ask kind="gym" data={{ plan }} send="Register" who="The front desk" /></aside></div>
  </Site>
}
