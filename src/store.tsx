import { flushSync } from 'react-dom'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { FileNote, RoleId, State } from './types'
import { dropHere, fromHere, keepHere, pack, wipeHere } from './pack'
import { act, tick, type Act } from './engine'
import { enquire } from './web'
import { seed } from './seed'
import { dayKey, role, ROLES } from './rules'
import { OTHER, wrongUnit, check, passOf, USER } from './auth'

const KEY = 'dl-group-demo', WHO = 'dl-group-session'
export const wipe = () => { try { localStorage.removeItem(KEY); localStorage.removeItem(WHO) } catch { /* memory only */ } }
function load(): State {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null') as State | null, f = seed()
    /* Fresh sample data each day, so dates never look old in a presentation. */
    if (s && s.v === f.v && s.day === dayKey(Date.now()) && Object.keys(f).every(k => k in s)) return tick(s, Date.now())
    return f
  } catch { return seed() }
}
/* shared: everybody on this address works on one copy. device: only this browser. lost: shared, but no connection now. */
export type Link = 'checking' | 'shared' | 'device' | 'lost'
interface Session { who: RoleId; token: string }
const saved = (): Session | null => { try { const at = Number(localStorage.getItem('dl-group-touch')); if (at && Date.now() - at > 15 * 60e3 && localStorage.getItem(WHO)) { localStorage.removeItem(WHO); sessionStorage.setItem('dl-idle', '1'); return null } const x = JSON.parse(localStorage.getItem(WHO) || 'null'); return x && ROLES.some(r => r.id === x.who) ? { who: x.who, token: String(x.token || '') } : null } catch { return null } }
interface Ctx { s: State; who: RoleId | null; signIn: (user: string, pass: string, unit?: string) => Promise<string | null>; signOut: (why?: string) => void; run: (a: Act, ok?: string) => boolean; send: (a: Act, ok?: string) => Promise<State | null>; ask: (a: Record<string, unknown>) => Promise<{ id?: string; error?: string }>; reset: () => void; addFile: (ref: string, f: File) => Promise<boolean>; getFile: (f: FileNote) => Promise<string | null>; toast: { text: string; bad: boolean; n: number } | null; say: (text: string, bad?: boolean) => void; link: Link }
const C = createContext<Ctx>(null as any)
export const useApp = () => useContext(C)

export function Store({ children }: { children: ReactNode }) {
  const [s, setS] = useState<State>(load), [link, setL] = useState<Link>('checking')
  const ref = useRef(s), lk = useRef<Link>('checking'), rev = useRef(0), base = useRef<State | null>(null), left = useRef(0), chain = useRef<Promise<unknown>>(Promise.resolve())
  const [ses, setSes] = useState<Session | null>(saved), who = ses?.who ?? null, pass = useRef(ses); pass.current = ses
  const me = useRef(who); me.current = who; const auth = (): Record<string, string> => ({ authorization: 'Bearer ' + (pass.current?.token || '') })
  const [toast, setToast] = useState<Ctx['toast']>(null)
  const n = useRef(0)
  const say = useCallback((text: string, bad = false) => setToast({ text, bad, n: ++n.current }), [])
  const setLink = (l: Link) => { lk.current = l; setL(l) }
  const put = (x: State) => { ref.current = x; setS(x); if (lk.current === 'device') try { localStorage.setItem(KEY, JSON.stringify(x)) } catch { /* memory only */ } }
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), toast.bad ? 6000 : 3500); return () => clearTimeout(t) }, [toast])
  const keep = (x: Session | null) => { pass.current = x; flushSync(() => setSes(x)); try { if (x) localStorage.setItem(WHO, JSON.stringify(x)); else localStorage.removeItem(WHO) } catch { /* memory only */ } }
  const signOut = (why?: string) => { base.current = null; rev.current = 0; keep(null); if (why) say(why, true) }
  /* The server checks the account. Without a server the same check runs here, and the data stays on this device. */
  const signIn = async (user: string, word: string, unit?: string): Promise<string | null> => {
    try {
      const r = await fetch('./api/state', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ login: { user, pass: word, unit } }) })
      if ([404, 405, 501].includes(r.status) || !(r.headers.get('content-type') || '').includes('json')) {
        const id = check(user, word); if (!id) return 'The user name or password is not right.'; if (wrongUnit(id, unit)) return OTHER
        base.current = null; if (lk.current !== 'device') { setLink('device'); put(load()) } keep({ who: id, token: '' }); return null
      }
      const b = await r.json(); if (!r.ok) return b.error || 'Sign in did not work. Try again.'
      rev.current = b.rev; base.current = b.state; setLink('shared'); put(b.state); keep({ who: b.who, token: b.token }); return null
    } catch { return 'No connection. Try again.' }
  }

  /* A visitor sends a request. With a server it goes to the shared copy, without one it stays on this device. */
  const ask = async (a: Record<string, unknown>) => {
    const here = () => { try { if (lk.current !== 'device') setLink('device'); const x = enquire(tick(structuredClone(ref.current), Date.now()), a, Date.now()); put(x); return { id: x.leads[0].id } } catch (e) { return { error: (e as Error).message } } }
    if (lk.current === 'device') return here()
    try {
      const r = await fetch('./api/state', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ enquiry: a }) })
      if ([404, 405, 501].includes(r.status) || !(r.headers.get('content-type') || '').includes('json')) return base.current ? { error: 'No connection. Try again.' } : here()
      const b = await r.json(); return r.ok ? { id: b.id as string } : { error: b.error || 'Try again.' }
    } catch { return { error: 'No connection. Try again.' } }
  }
  const take = (b: any, mine: boolean) => {
    if (typeof b?.rev !== 'number' || !b.state || b.rev < rev.current) return
    const old = base.current; rev.current = b.rev; base.current = b.state
    if (left.current === 0 || mine) put(b.state)
    const top = b.state.log[0], was = old?.log[0]
    if (!mine && old && top && (top.at !== was?.at || top.text !== was?.text) && top.role !== me.current) say(`${role(top.role).title}: ${top.text}`)
  }
  useEffect(() => {
    if (!who) return
    let stop = false, t = 0, last = Date.now()
    const awake = () => { last = Date.now() }
    const ask = async () => {
      if (stop) return
      if (!document.hidden && left.current === 0) try {
        const r = await fetch(`./api/state?rev=${rev.current}`, { cache: 'no-store', headers: auth() })
        const off = r.status === 404 || r.status === 501 || !(r.headers.get('content-type') || '').includes('json')
        if (off && !base.current) { setLink('device'); return }
        if (r.status === 401) { signOut('Please sign in again.'); return }
        if (!r.ok) throw 0
        const b = await r.json(); if (stop) return
        if (lk.current !== 'shared') setLink('shared')
        if (left.current === 0) take(b, false)
      } catch { if (stop) return; if (base.current) setLink('lost'); else { setLink('device'); return } }
      t = window.setTimeout(ask, Date.now() - last > 300_000 ? 30_000 : 4000) // slower when nobody touches the page
    }
    const back = () => { if (!document.hidden && base.current) { clearTimeout(t); awake(); void ask() } }
    void ask(); addEventListener('pointerdown', awake); addEventListener('keydown', awake); document.addEventListener('visibilitychange', back)
    return () => { stop = true; clearTimeout(t); removeEventListener('pointerdown', awake); removeEventListener('keydown', awake); document.removeEventListener('visibilitychange', back) }
  }, [who])

  const post = (a: Act) => say2({ action: a })
  const say2 = (body: Record<string, unknown>): Promise<State | null> => {
    left.current++; const h = auth()
    const job = chain.current.then(async () => {
      let b: any = null
      try { const r = await fetch('./api/state', { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: JSON.stringify(body) }); b = await r.json(); if (r.status === 401) { left.current--; signOut('Please sign in again.'); return null } setLink('shared') } catch { setLink('lost'); b = { error: 'No connection. This change was not saved.' } }
      left.current--; take(b, left.current === 0)
      if (b.error) { if (base.current && left.current === 0) put(base.current); say(b.error, true); return null }
      return b.state as State
    })
    chain.current = job.catch(() => null); return job
  }
  /* The change shows at once. In shared mode the server then confirms it, or takes it back and says why. */
  const run = (a: Act, ok?: string) => {
    const gone = a.t === 'fileDel' ? ref.current.files.find(f => f.id === a.id)?.key : ''
    try { put(act(ref.current, who!, a)) } catch (e) { say((e as Error).message, true); return false }
    if (ok) say(ok); if (base.current) void post(a); else if (gone) void dropHere(gone).catch(() => {}); return true
  }
  const send = async (a: Act, ok?: string) => {
    if (base.current) { const x = await post(a); if (x && ok) say(ok); return x }
    return run(a, ok) ? ref.current : null
  }
  /* The picture itself never travels with the shared data. It is fetched once, when somebody looks at it. */
  const seenFiles = useRef(new Map<string, string>())
  const addFile = async (ref2: string, file: File) => {
    try {
      const p = await pack(file)
      if (base.current) { const x = await say2({ file: { ref: ref2, name: p.name, data: p.data } }); if (x) { const n = x.files.find(f => f.ref === ref2); if (n) seenFiles.current.set(n.key, p.data); say('The file is saved.') } return !!x }
      const key = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join(''); act(ref.current, who!, { t: 'fileAdd', ref: ref2, name: p.name, type: p.type, size: p.size, key }); seenFiles.current.set(key, p.data); await keepHere(key, p.data).catch(() => {}); return run({ t: 'fileAdd', ref: ref2, name: p.name, type: p.type, size: p.size, key }, 'The file is saved.')
    } catch (e) { say((e as Error).message, true); return false }
  }
  const getFile = async (f: FileNote) => {
    const had = seenFiles.current.get(f.key); if (had) return had
    try { const d = base.current ? await fetch('./api/state?file=' + f.key, { cache: 'no-store', headers: auth() }).then(async r => (r.ok ? (await r.json()).data as string : null)) : await fromHere(f.key) || null; if (d) seenFiles.current.set(f.key, d); return d } catch { return null }
  }
  const reset = () => { if (base.current) void post({ t: 'reset' }).then(x => x && say('Fresh sample data is ready for everybody.')); else { void wipeHere().catch(() => {}); put(seed()); say('Fresh sample data is ready.') } }
  return <C.Provider value={{ s, who, signIn, signOut, run, send, ask, reset, addFile, getFile, toast, say, link }}>{children}</C.Provider>
}
