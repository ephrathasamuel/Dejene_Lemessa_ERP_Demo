import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation } from 'react-router-dom'
import { AlertTriangle, ArrowRight, Check, CheckCheck, ChevronDown, ChevronRight, Search, X } from 'lucide-react'
import { br, role, todos } from './rules'
import { t } from './i18n/t'
import { useApp } from './store'

/* These home pages are the work itself, so no list stands above them. */
const SELF = ['/central', '/head', '/rounds', '/entry', '/desk', '/till', '/attendance', '/sitestore', '/coach', '/room']
export function Page({ title, sub, tone = 'central', right, children }: { title: string; sub?: ReactNode; tone?: string; right?: ReactNode; children: ReactNode }) {
  const { who } = useApp(), at = useLocation().pathname
  useEffect(() => { document.title = t(title) + ', Dejene Lemessa Group' }, [title])
  return <div className={'page t-' + tone}><header className="phead"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{right && <div className="pright">{right}</div>}</header>{who && !SELF.includes(at) && at === role(who).home && <Turn />}{children}</div>
}
/* What this person should do now, found in the records. The first thing on every home page. */
export function Turn({ max = 3 }: { max?: number }) {
  const { s, who } = useApp(), all = todos(s, who!), [more, setMore] = useState(false), list = more ? all : all.slice(0, max)
  if (!all.length) return <p className="clear"><CheckCheck size={18} />Nothing waits for you now.</p>
  return <section className="turn" aria-label="Your turn"><h2>Your turn <em>{all.length}</em></h2><ul>{list.map(x => <li key={x.id}><Link to={x.to}><span><b>{x.text}</b><small className={x.late ? 'bad' : ''}>{x.note}</small></span><i>{x.act}<ArrowRight size={15} /></i></Link></li>)}</ul>{all.length > max && <button className="lnk" onClick={() => setMore(!more)}>{more ? 'Show fewer' : `Show ${all.length - max} more`}</button>}</section>
}
/* The logos the companies use themselves. Trading has sent none yet, so its name is written. */
const LOGO: Record<string, [string, string]> = { trading: ['trading', 'Dejene Lemessa Trading PLC'], construction: ['golden-palace', 'Golden Palace Real Estate'], fitness: ['no1-fitness', 'No.1 Fitness and Spa'] }
export const hasLogo = (d: string) => d in LOGO
export const Logo = ({ d }: { d: string }) => (LOGO[d] ? <span className="logo"><img className="lt" src={`./logos/${LOGO[d][0]}-light.png`} alt={LOGO[d][1]} /><img className="dk" src={`./logos/${LOGO[d][0]}-dark.png`} alt={LOGO[d][1]} /></span> : null)
export function Card({ title, note, right, children, className = '' }: { title?: ReactNode; note?: ReactNode; right?: ReactNode; children?: ReactNode; className?: string }) {
  return <section className={'card ' + className}>{(title || right) && <div className="chead"><div>{title && <h2>{title}</h2>}{note && <p>{note}</p>}</div>{right}</div>}{children}</section>
}
export function Stat({ label, value, note, to, tone }: { label: string; value: ReactNode; note?: ReactNode; to?: string; tone?: 'bad' | 'warn' | 'good' }) {
  const b = <><span className="sl">{label}{to && <ChevronRight size={15} />}</span><b className="sv">{value}</b>{note && <span className={'sn ' + (tone || '')}>{tone === 'bad' || tone === 'warn' ? <AlertTriangle size={13} /> : tone === 'good' ? <Check size={13} /> : null}{note}</span>}</>
  return to ? <Link className="stat go" to={to}>{b}</Link> : <div className="stat">{b}</div>
}
export const Tag = ({ k = 'mute', children }: { k?: 'good' | 'warn' | 'bad' | 'mute' | 'info'; children: ReactNode }) => <span className={'tag ' + k}><i />{children}</span>
export const Empty = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>
export const Find = ({ value, onChange, label, hint }: { value: string; onChange: (v: string) => void; label: string; hint: string }) => <div className="find"><Search size={17} /><input aria-label={label} placeholder={hint} value={value} onChange={e => onChange(e.target.value)} />{value && <button className="icon" aria-label="Clear the search" onClick={() => onChange('')}><X size={16} /></button>}</div>

/* A long list shows its first lines. The arrow opens 50 more at a time. */
export function More<T>({ list, n = 8, children }: { list: T[]; n?: number; children: (shown: T[]) => ReactNode }) {
  const [extra, set] = useState(0), rest = list.length - n - extra, all = rest <= 0
  return <>{children(list.slice(0, n + extra))}{list.length > n && <button type="button" className="more" aria-expanded={all} onClick={() => set(all ? 0 : extra + 50)}>{all ? 'Show fewer' : `Show ${Math.min(50, rest)} more`}<ChevronDown size={18} /></button>}</>
}
/* A closed group with an arrow. It keeps older days out of the way. */
export function Fold({ title, count, open: first = false, children }: { title: ReactNode; count: number; open?: boolean; children: ReactNode }) {
  const [open, set] = useState(first)
  return <section className="card flush fold"><h2><button type="button" aria-expanded={open} onClick={() => set(!open)}><span>{title}</span><em>{count}</em><ChevronDown size={20} /></button></h2>{open && children}</section>
}
/* A tab that another page can open directly, for example /stock?tab=moves */
export function useTab(first: string) {
  const l = useLocation(), q = new URLSearchParams(l.search).get('tab'), [tab, set] = useState(q || first)
  useEffect(() => { if (q) set(q) }, [l.key, q])
  return [tab, set] as const
}
export function useWide(px = 1100) {
  const q = `(min-width: ${px}px)`, [w, set] = useState(() => matchMedia(q).matches)
  useEffect(() => { const m = matchMedia(q), f = () => set(m.matches); addEventListener('resize', f); f(); return () => removeEventListener('resize', f) }, [q])
  return w
}

export function Sheet({ title, onClose, children, wide, small }: { title: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean; small?: boolean }) {
  const box = useRef<HTMLDivElement>(null), id = useId(), close = useRef(onClose); close.current = onClose
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    box.current?.focus() // the panel itself, so it opens at the top and no phone keyboard jumps up
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current()
      if (e.key === 'Tab' && box.current) {
        const f = [...box.current.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input, textarea')]; if (!f.length) return
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus() } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus() }
      }
    }
    document.addEventListener('keydown', k); document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = ''; prev?.focus?.() }
  }, [])
  return createPortal(<div className="scrim" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}><div ref={box} tabIndex={-1} className={'sheet' + (wide ? ' wide' : small ? ' small' : '')} role="dialog" aria-modal="true" aria-labelledby={id}><div className="shead"><h2 id={id}>{title}</h2><button className="icon" aria-label="Close" onClick={onClose}><X size={19} /></button></div><div className="sbody">{children}</div></div></div>, document.body)
}
export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) { return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label> }
export function Num({ value, onChange, min = 0, step, ...p }: { value: number | ''; onChange: (n: number | '') => void; min?: number; step?: number; [k: string]: any }) { return <input type="number" inputMode="decimal" min={min} step={step} value={value} onChange={e => onChange(e.target.value === '' ? '' : Number(e.target.value))} {...p} /> }

/* Our own dropdown. Arrow keys, Home, End, typing the first letters, Enter and Escape all work.
   Focus stays on the button, so it also behaves inside a slide in panel. */
export function Pick({ value, onChange, items, label }: { value: string; onChange: (v: string) => void; items: [string, string][]; label: string }) {
  const [open, setOpen] = useState(false), [at, setAt] = useState(0), [pos, setPos] = useState<React.CSSProperties>({}), btn = useRef<HTMLButtonElement>(null), list = useRef<HTMLUListElement>(null), id = useId(), typed = useRef({ s: '', t: 0 })
  const i = items.findIndex(x => x[0] === value), cur = items[i], blank = !cur || cur[0] === ''
  const place = () => { const r = btn.current?.getBoundingClientRect(); if (!r) return; const under = innerHeight - r.bottom - 14, over = r.top - 14, up = under < 220 && over > under, w = Math.max(r.width, 180); setPos({ left: Math.max(8, Math.min(r.left, innerWidth - w - 8)), width: Math.min(w, innerWidth - 16), maxHeight: Math.min(320, up ? over : under), ...(up ? { bottom: innerHeight - r.top + 6 } : { top: r.bottom + 6 }) }) }
  const show = () => { place(); setAt(Math.max(0, i)); setOpen(true) }, take = (n: number) => { const x = items[n]; if (x) onChange(x[0]); setOpen(false) }
  useLayoutEffect(() => { if (open) list.current?.children[at]?.scrollIntoView({ block: 'nearest' }) }, [open, at])
  useEffect(() => {
    if (!open) return
    const out = (e: Event) => { const n = e.target as Node; if (!btn.current?.contains(n) && !list.current?.contains(n)) setOpen(false) }, move = (e: Event) => { if (!list.current?.contains(e.target as Node)) place() }
    document.addEventListener('pointerdown', out, true); addEventListener('scroll', move, true); addEventListener('resize', move)
    return () => { document.removeEventListener('pointerdown', out, true); removeEventListener('scroll', move, true); removeEventListener('resize', move) }
  }, [open])
  const key = (e: React.KeyboardEvent) => {
    const k = e.key
    if (!open) { if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(k)) { e.preventDefault(); show() } return }
    if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false) } else if (k === 'Tab') setOpen(false)
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); take(at) }
    else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(k)) { e.preventDefault(); setAt(k === 'Home' ? 0 : k === 'End' ? items.length - 1 : Math.max(0, Math.min(items.length - 1, at + (k === 'ArrowDown' ? 1 : -1)))) }
    else if (k.length === 1) { const n = Date.now(); typed.current = { s: (n - typed.current.t < 700 ? typed.current.s : '') + k.toLowerCase(), t: n }; const f = items.findIndex(x => x[0] !== '' && t(x[1]).toLowerCase().startsWith(typed.current.s)); if (f >= 0) setAt(f) }
  }
  return <><button ref={btn} type="button" className={'pick' + (open ? ' on' : '')} role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={id} aria-label={label} aria-activedescendant={open ? `${id}${at}` : undefined} data-value={value} onClick={() => (open ? setOpen(false) : show())} onKeyDown={key}><span className={blank ? 'none' : ''}>{cur ? cur[1] : 'Choose'}</span><ChevronDown size={17} /></button>
    {open && createPortal(<ul ref={list} id={id} className="menu" role="listbox" aria-label={label} style={pos}>{items.map(([k, x], n) => <li key={k} id={`${id}${n}`} role="option" aria-selected={k === value} data-value={k} className={(n === at ? 'at' : '') + (k === '' ? ' none' : '')} onPointerMove={() => n !== at && setAt(n)} onClick={() => take(n)}><span>{x}</span>{k === value && k !== '' && <Check size={16} />}</li>)}</ul>, document.body)}</>
}
/* A slider with its value beside it. */
export function Slide({ value, onChange, min = 0, max, step = 1, unit = '', label }: { value: number; onChange: (n: number) => void; min?: number; max: number; step?: number; unit?: string; label: string }) {
  return <div className="slide"><input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} style={{ ['--p' as any]: `${(value - min) / (max - min) * 100}%` }} /><output>{value}{unit}</output></div>
}
export function Seg({ value, onChange, items, label }: { value: string; onChange: (v: string) => void; items: [string, ReactNode, (number | string)?][]; label?: string }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { const b = box.current, x = b?.querySelector<HTMLElement>('[aria-pressed=true]'); if (b && x && b.scrollWidth > b.clientWidth) b.scrollLeft = x.offsetLeft - 40 }, [value])
  return <div className="seg" role="group" aria-label={label} ref={box}>{items.map(([k, x, n]) => <button type="button" key={k} aria-pressed={k === value} onClick={() => onChange(k)}>{x}{n !== undefined && <em>{n}</em>}</button>)}</div>
}

/* One series per chart, so no legend. The last bar is the month still running. */
export function Bars({ data, labels, color, name }: { data: number[]; labels: string[]; color: string; name: string }) {
  const [on, setOn] = useState<number | null>(null), max = Math.max(...data, 1), i = on ?? data.length - 1
  return <figure className="bars" aria-label={`${name}: ${data.map((d, j) => `${labels[j]} ${br(d)}`).join(', ')}`}>
    <figcaption><b>{br(data[i])}</b> {labels[i]}{i === data.length - 1 ? ' so far' : ''}</figcaption>
    <div className="plot" onMouseLeave={() => setOn(null)}>{data.map((d, j) => <button type="button" key={j} tabIndex={-1} aria-hidden="true" className={'bar' + (j === data.length - 1 ? ' now' : '') + (on === j ? ' on' : '')} onMouseEnter={() => setOn(j)} onClick={() => setOn(j)}><i style={{ height: `calc((100% - 24px) * ${Math.max(0.02, d / max).toFixed(4)})`, ['--c' as any]: color }} /><span>{labels[j]}</span></button>)}</div>
  </figure>
}
/* Lengths beside each other, each with its own name and number. */
export function Lanes({ rows, color, max: top }: { max?: number; rows: { name: string; value: number; text: string; right?: ReactNode; note?: string }[]; color?: string }) {
  const max = top ?? Math.max(...rows.map(r => r.value), 1)
  return <ul className="lanes">{rows.map(r => <li key={r.name}><span>{r.name}{r.note && <small>{r.note}</small>}</span><i><u style={{ width: `${Math.max(r.value ? 1.5 : 0, r.value / max * 100)}%`, ['--d' as any]: color }} /></i><b>{r.text}</b>{r.right !== undefined && <span className="lr">{r.right}</span>}</li>)}</ul>
}
export const Meter = ({ value, mark, tone, label }: { value: number; mark?: number; tone?: string; label: string }) => <div className={'meter ' + (tone || '')} role="img" aria-label={label} title={label}><i style={{ width: Math.min(100, value * 100) + '%' }} />{mark !== undefined && <em style={{ left: Math.min(100, mark * 100) + '%' }} />}</div>
export const KV = ({ rows }: { rows: [ReactNode, ReactNode, string?][] }) => <table className="kv"><tbody>{rows.map(([a, b, c], i) => <tr key={i} className={c}><th>{a}</th><td>{b}</td></tr>)}</tbody></table>

/* A drawn signature. Points are kept as a short path, not a picture. */
export function SignPad({ onChange }: { onChange: (p: string) => void }) {
  const [d, setD] = useState(''), draw = useRef(false), path = useRef('')
  const pt = (e: React.PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(); return `${Math.round((e.clientX - r.left) / r.width * 400)} ${Math.round((e.clientY - r.top) / r.height * 120)}` }
  return <div className="sign"><svg viewBox="0 0 400 120" preserveAspectRatio="none" aria-label="Sign here"
    onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); draw.current = true; path.current += `M${pt(e)}`; setD(path.current) }}
    onPointerMove={e => { if (draw.current && path.current.length < 6000) { path.current += `L${pt(e)}`; setD(path.current) } }}
    onPointerUp={() => { draw.current = false; onChange(path.current.includes('L') ? path.current : '') }} onPointerCancel={() => { draw.current = false }}>
    <path d={d} /></svg>{!d && <span>Sign here with your finger or mouse</span>}<button type="button" className="lnk" onClick={() => { path.current = ''; setD(''); onChange('') }}>Clear</button></div>
}
