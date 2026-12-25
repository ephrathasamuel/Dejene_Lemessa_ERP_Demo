import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Boxes, Building2, Check, CircleAlert, Clock, Dumbbell, Eye, EyeOff, Network, type LucideIcon } from 'lucide-react'
import { useApp } from './store'
import { DEPTS, role, ROLES } from './rules'
import { check, passOf, UNITS, USER, type Unit } from './auth'
import { addis, start } from './scene'
import { facts } from './landing'
import { wish } from './guide'
import { LangSwitch } from './lang'
import { ThemeSwitch, useMode } from './theme'

export const DOOR: Record<Unit, { name: string; line: string; I: LucideIcon }> = {
  central: { name: 'Central management', line: 'Decisions, money and people for the whole group', I: Network },
  trading: { name: 'Trading', line: 'Imports, warehouse and the five showrooms', I: Boxes },
  construction: { name: 'Construction and Real Estate', line: 'The tower, the site and Golden Palace homes', I: Building2 },
  fitness: { name: 'Fitness and Spa', line: 'Members, classes and spa bookings', I: Dumbbell },
}
export function Login() {
  const { signIn } = useApp(), nav = useNavigate(), at = useLocation(), dark = useMode() === 'dark', qs = new URLSearchParams(at.search), as = ROLES.find(r => r.id === qs.get('as')), q = (as ? as.div : qs.get('unit')) as Unit
  const [unit, setUnit] = useState<Unit | null>(UNITS.includes(q) ? q : null), [user, setUser] = useState(as ? USER[as.id] : ''), [pass, setPass] = useState(as ? passOf(as.id) : ''), [show, setShow] = useState(false), [err, setErr] = useState(''), [idle] = useState(() => { try { return sessionStorage.getItem('dl-idle') === '1' } catch { return false } }), [busy, setBusy] = useState(false), [dept, setDept] = useState(() => (UNITS.includes(q) ? (as && DEPTS[q].find(d => d[1].includes(as.id))?.[0]) || DEPTS[q][0][0] : ''))
  const cv = useRef<HTMLCanvasElement>(null), pk = useRef<Unit>(unit || 'central'), dk = useRef(dark), pw = useRef<HTMLInputElement>(null); pk.current = unit || 'central'; dk.current = dark
  const f = useMemo(facts, []), still = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  useEffect(() => { document.title = 'Sign in, Dejene Lemessa Group'; return start(cv.current!, { facts: () => f, pick: () => pk.current, close: true, still, label: () => {}, hour: () => addis(), dark: () => dk.current, free: () => ({ x: 0, y: 0, w: cv.current!.clientWidth, h: cv.current!.clientHeight * 0.88 }) }) }, [])
  useEffect(() => { if (as) wish.as = '' }, [])
  const choose = (u: Unit) => { setUnit(u); setDept(DEPTS[u][0][0]); setUser(''); setPass(''); setErr('') }
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); if (!unit) return setErr('Choose your company first.'); if (!user.trim() || !pass) return setErr('Write your user name and password.')
    setBusy(true); setErr(''); const x = await signIn(user, pass, unit!); setBusy(false)
    if (x) { setErr(x); pw.current?.focus(); return }
    try { sessionStorage.removeItem('dl-idle') } catch { /* nothing kept */ }
    const id = check(user, pass), next = (at.state as { next?: string } | null)?.next, me = id && role(id)
    nav(me && next && me.pages.includes(next.split('?')[0]) ? next : me ? me.home : '/', { replace: true })
  }
  return <main className={'login t-' + (unit || 'central')}>
    <div className="lscene"><canvas ref={cv} aria-hidden="true" /><div><p>{unit ? DOOR[unit].name : 'Dejene Lemessa Group'}</p><span>{unit ? DOOR[unit].line : 'Three companies and one central management'}</span></div></div>
    <div className="lform">
      <header><Link to="/" className="back"><ArrowLeft size={17} />Home page</Link><span className="grow" /><LangSwitch /><ThemeSwitch /></header>
      <h1>Sign in</h1>
      {idle && !err && <p className="note" role="status"><Clock size={16} />You were signed out after 15 minutes without activity.</p>}
      <h2 className="ask" id="co">Which company do you work for?</h2>
      <div className="doors" role="group" aria-labelledby="co">{UNITS.map(u => { const { I, name } = DOOR[u]; return <button type="button" key={u} className={'t-' + u} aria-pressed={u === unit} onClick={() => choose(u)}><I size={21} strokeWidth={1.8} /><span>{name}</span></button> })}</div>
      {unit && <><form onSubmit={go} noValidate>
        <label className="field"><span>User name</span><input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={user} onChange={e => { setUser(e.target.value); setErr('') }} /></label>
        <label className="field"><span>Password</span><span className="pw"><input ref={pw} name="password" autoComplete="current-password" type={show ? 'text' : 'password'} value={pass} onChange={e => { setPass(e.target.value); setErr('') }} /><button type="button" className="icon" aria-label={show ? 'Hide the password' : 'Show the password'} onClick={() => setShow(!show)}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>
        {err && <p className="note bad" role="alert"><CircleAlert size={16} />{err}</p>}
        <button className="btn main big" disabled={busy}>{busy ? 'Signing in' : 'Sign in'}<ArrowRight size={18} /></button>
      </form>
      <section className="demoacc"><h2>Demo accounts of {DOOR[unit].name}</h2><p className="quiet">Choose the department, then press one to fill it in. These passwords are open on purpose, for the presentation only.</p>
        <div className="chips" role="group" aria-label="Department">{DEPTS[unit].map(([n]) => <button key={n} type="button" aria-pressed={n === dept} onClick={() => setDept(n)}>{n}</button>)}</div>
        <ul className="rows tight" key={unit + dept}>{(DEPTS[unit].find(d => d[0] === dept) || DEPTS[unit][0])[1].map(id => <li key={id}><button type="button" aria-pressed={user === USER[id]} onClick={() => { setUser(USER[id]); setPass(passOf(id)); setErr('') }}><span className="rmain"><b>{role(id).title}</b><small>{role(id).job}</small></span>{user === USER[id] ? <Check size={18} /> : <span className="fill">Fill in</span>}</button></li>)}</ul></section></>}
    </div>
  </main>
}
