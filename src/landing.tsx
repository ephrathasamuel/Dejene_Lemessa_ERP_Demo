import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowRight, Clock } from 'lucide-react'
import { addis, start, type Facts, type Spot } from './scene'
import { LangSwitch } from './lang'
import { ThemeSwitch, useMode } from './theme'
import { UNITS } from './auth'
import { DOOR } from './login'
import { Shot } from './public'
import { Logo } from './ui'
import { seed } from './seed'

/* The public page. Only facts from public pages are shown here, never a figure from inside the companies. */
const DAY: [number, Spot | null, string][] = [
  [0, null, 'Before the city wakes'], [6, 'fitness', 'The first members arrive to train'], [8.5, 'trading', 'All five showrooms open'], [10, 'trading', 'New pipes and tiles reach the warehouse'],
  [12, 'construction', 'Materials arrive at the tower'], [14, 'central', 'One team looks after all three companies'], [16.5, 'construction', 'The site closes another day of work'], [18, 'fitness', 'The busiest hours at the gym and spa'], [19.5, 'trading', 'The showrooms close'], [21, 'construction', 'Every lit window is a home already taken'],
]
const clock = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`
/* What the model shows is decoration, apart from the number of homes taken, which is public. */
export function facts(): Facts { const s = seed(); return { floors: 27, built: s.structureFloor, taken: new Set(s.units.filter(u => u.status !== 'available').map(u => u.id)), ships: 3, up: { trading: 2, construction: 2, fitness: 1 }, down: { trading: 1, construction: 1, fitness: 1 } } }
const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })

export function Landing() {
  const cv = useRef<HTMLCanvasElement>(null), open = useRef<HTMLDivElement>(null), tags = useRef<Record<string, HTMLElement | null>>({}), mode = useMode()
  const still = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, []), f = useMemo(facts, [])
  /* The clock is the real time in Addis Ababa until the visitor moves it. */
  const [hour, setHour] = useState(addis), [live, setLive] = useState(true), h = useRef(hour), drawn = useRef(hour), dk = useRef(mode === 'dark'), own = useRef(false); h.current = hour; dk.current = mode === 'dark'
  useEffect(() => { if (!live) return; const t = setInterval(() => setHour(addis()), 5000); return () => clearInterval(t) }, [live])
  useEffect(() => {
    const stop = start(cv.current!, { facts: () => f, pick: () => null, still, dark: () => dk.current, hour: () => { drawn.current = still || own.current ? h.current : drawn.current + (h.current - drawn.current) * 0.07; return drawn.current },
      label: (k, x, y) => { const el = tags.current[k]; if (el) el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)` },
      free: () => { const a = open.current!.getBoundingClientRect(), b = cv.current!.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height } } })
    document.title = 'Dejene Lemessa Trading PLC and Sister Companies'; return stop
  }, [])
  const move = (v: number) => { own.current = true; setLive(false); setHour(v) }, now = () => { own.current = false; setLive(true); setHour(addis()) }
  const ev = [...DAY].reverse().find(d => d[0] <= hour + 0.01) || DAY[0]
  return <div className="site">
    <header className="nav"><Link to="/" className="brand"><b>Dejene Lemessa</b><span>Trading PLC and Sister Companies</span></Link>
      <nav aria-label="Companies">{(['trading', 'construction', 'fitness'] as const).map(k => <button key={k} onClick={() => jump(k)}>{k === 'construction' ? 'Golden Palace' : k === 'fitness' ? 'No.1 Fitness' : 'Trading'}</button>)}</nav>
      <div className="tools"><LangSwitch /><ThemeSwitch /><Link className="btn main" to="/login">Sign in</Link></div></header>
    <main>
      <section className="hero"><canvas ref={cv} aria-hidden="true" />
        <div className="htext"><h1>We supply it, build it and look after it.</h1><p>Pipes and bathrooms, homes in Hayahulet, and a place to train and rest. Three companies in Addis Ababa, run as one group.</p><div className="acts"><button className="btn main big" onClick={() => jump('trading')}>See the companies<ArrowDown size={18} /></button><Link className="btn big" to="/login">Staff sign in</Link></div></div>
        <div className="lview" ref={open} />
        <div className="ltags">{UNITS.map(k => <button key={k} ref={e => { tags.current[k] = e }} tabIndex={-1} aria-hidden="true" className={ev[1] === k ? 'lit' : ''} onClick={() => jump(k === 'central' ? 'portal' : k)}><b>{k === 'central' ? 'Central management' : k === 'construction' ? 'Golden Palace' : k === 'fitness' ? 'No.1 Fitness and Spa' : 'Trading'}</b></button>)}</div>
        <div className="lday"><p><b translate="no">{clock(hour)}</b><span>{ev[2]}</span></p><input type="range" className="sun" min={0} max={23.95} step={0.05} value={hour} aria-label="Time of day in the model" aria-valuetext={clock(hour)} onChange={e => move(Number(e.target.value))} />{live ? <span className="live"><i />Addis Ababa, now</span> : <button onClick={now}><Clock size={15} />Back to now</button>}</div>
      </section>
      <section id="trading" className="sec t-trading"><div className="stext"><Logo d="trading" /><h2>Trading</h2><p className="lead">Everything between the water main and the bathroom mirror.</p>
        <ul className="goods"><li><b>Pipes and fittings</b><span>PPR, UPVC and HDPE</span></li><li><b>Ceramics</b><span>Floors and walls</span></li><li><b>Sanitary ware</b><span>Basins, toilets and taps</span></li><li><b>Bathroom suites</b><span>Complete sets</span></li><li><b>Waterproofing</b><span>Under the tiles and on the roof</span></li></ul>
        <p className="places"><b>1</b> warehouse and <b>5</b> showrooms</p><Link className="btn main big" to="/catalogue">Browse the products<ArrowRight size={18} /></Link></div>
        <Pipes /><Doors rows={[['tub', 'Bathrooms', 'Sanitary ware'], ['tap', 'Taps and showers', 'Taps and showers'], ['tiles', 'Tiles', 'Tiles']].map(([k, n, c]) => [k, n, '/catalogue?c=' + encodeURIComponent(c)])} /></section>
      <section id="construction" className="sec t-construction flip"><div className="stext"><Logo d="construction" /><h2>Golden Palace Real Estate</h2><p className="lead">187 homes above Hayahulet, on floors 11 to 27.</p>
        <dl className="big3"><div><dt>Available</dt><dd>102</dd></div><div><dt>Reserved</dt><dd>50</dd></div><div><dt>Sold</dt><dd>35</dd></div></dl>
        <ul className="goods"><li><b>1 bedroom</b><span>from 86 m²</span></li><li><b>3 bedrooms</b><span>up to 165 m²</span></li><li><b>First payment</b><span>5% of the price</span></li><li><b>Golden Expo</b><span>31 December 2026 to 3 January 2027</span></li></ul><Link className="btn main big" to="/apartments">Ask about a home<ArrowRight size={18} /></Link></div>
        <Tower /><Doors rows={[['tower', 'The building', '/apartments'], ['waiting', 'Waiting area', '/apartments'], ['parking', 'Parking below', '/apartments']]} /></section>
      <section id="fitness" className="sec t-fitness"><div className="stext"><Logo d="fitness" /><h2>No.1 Fitness and Spa</h2><p className="lead">Train hard, then choose your temperature. In Semit 72 since 2022.</p>
        <ul className="goods"><li><b>Train</b><span>Gym, spin, aerobics and personal training</span></li><li><b>Rest</b><span>Sauna, steam, Jacuzzi, ice bath, Moroccan bath, hammam and massage</span></li><li><b>Follow up</b><span>Trainers check each member again every four to six weeks</span></li></ul><Link className="btn main big" to="/membership">Become a member<ArrowRight size={18} /></Link></div>
        <Heat /><Doors rows={[['reception', 'Reception', '/membership'], ['gym', 'Gym', '/membership'], ['spa', 'Spa', '/membership']]} /></section>
      <section id="portal" className="portal"><div><h2>One system behind the group</h2><p className="lead">Each unit has its own workspace. Requests go up, decisions come down, and the books of the three companies are compared every day.</p></div>
        <ul>{UNITS.map(k => { const { I, name, line } = DOOR[k]; return <li key={k}><Link to={'/login?unit=' + k} className={'t-' + k}><i><I size={24} strokeWidth={1.7} /></i><span><b>{name}</b><small>{line}</small></span><ArrowRight size={20} /></Link></li> })}</ul></section>
    </main>
    <footer className="foot"><span>Demonstration. Company facts come from public pages, 24 December 2026. Golden Palace and No.1 pictures are their own, apart from the waiting area, which is a sample. Product photos are samples.</span><Link to="/about" className="lnk">What is sample and what is confirmed</Link></footer>
  </div>
}

/* Photos that open the page behind them. */
const Doors = ({ rows }: { rows: string[][] }) => <div className="shots">{rows.map(([k, n, to]) => <Link key={k} to={to}><Shot k={k} /><span>{n}<ArrowRight size={17} /></span></Link>)}</div>
/* Pipe ends at one scale: the small ones above, the two large ones below. */
function Pipes() {
  const P: [number, string, number, number][][] = [[[20, 'PPR', 0.17, 60], [25, 'PPR', 0.17, 158], [32, 'PPR', 0.17, 272], [50, 'UPVC', 0.06, 420]], [[63, 'HDPE', 0.1, 114], [110, 'UPVC', 0.05, 358]]], base = [134, 440], K = 2.35
  return <figure className="fig pipes"><svg viewBox="0 0 500 470" role="img" aria-label="Six common pipe sizes drawn at one scale, from 20 to 110 millimetres">{P.map((row, j) => row.map(([d, m, w, cx], i) => { const r = d * K / 2; return <g key={d}><circle cx={cx} cy={base[j] - r} r={r - r * w} className={'m-' + m} strokeWidth={r * w * 2} style={{ animationDelay: (j * 4 + i) * 70 + 'ms' }} /><text x={cx} y={base[j] + 23} textAnchor="middle">{d}</text></g> }))}</svg>
    <figcaption>Common sizes at one scale, in millimetres. <span><i className="m-PPR" />PPR</span><span><i className="m-HDPE" />HDPE</span><span><i className="m-UPVC" />UPVC</span></figcaption></figure>
}
/* A cut through the building: 17 floors of 11 homes, the lower floors, the ground and four basements. */
function Tower() {
  const st = (i: number) => (i < 35 ? 'sold' : i < 85 ? 'res' : 'free')
  return <figure className="fig cut"><svg viewBox="0 0 420 430" role="img" aria-label="187 homes on 17 floors: 102 available, 50 reserved, 35 sold">{Array.from({ length: 187 }, (_, i) => { const row = Math.floor(i / 11), col = i % 11; return <rect key={i} x={98 + col * 21} y={16 + (16 - row) * 15.5} width={17} height={11.5} rx={2.5} className={st(i)} /> })}
      <text x={86} y={26} textAnchor="end">27</text><text x={86} y={274} textAnchor="end">11</text>{Array.from({ length: 10 }, (_, i) => <rect key={'l' + i} x={98} y={282 + i * 7.6} width={227} height={5} rx={2} className="low" />)}
      <rect x={20} y={361} width={380} height={2} className="land" />{Array.from({ length: 4 }, (_, i) => <rect key={'b' + i} x={78} y={369 + i * 14} width={267} height={10.5} rx={2.5} className="base" />)}<text x={66} y={400} textAnchor="end">4 below</text></svg>
    <figcaption>One window is one home. The colours show how many, not which ones. <span><i className="sold" />Sold</span><span><i className="res" />Reserved</span><span><i className="free" />Available</span></figcaption></figure>
}
/* One colour family from light to deep, because the figures are one scale from cool to hot. */
function Heat() {
  const T: [string, number][] = [['Ice bath', 10], ['Jacuzzi', 38], ['Steam', 45], ['Hammam', 48], ['Sauna', 80]]
  return <figure className="fig heat"><ul>{T.map(([n, d], i) => <li key={n}><b translate="no">{d}°</b><i className={'h' + i} style={{ height: `calc(var(--tall) * ${d / 80})` }} /><span>{n}</span></li>)}</ul><figcaption>Typical temperatures in °C. The spa sets its own.</figcaption></figure>
}
