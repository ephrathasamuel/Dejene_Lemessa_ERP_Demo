/* One shared copy of the demonstration, so several people see each other's work.
   The same rules run here as in the browser, so nobody can skip them. */
import { act, RuleError, tick } from '../src/engine'
import { seed } from '../src/seed'
import { dayKey, role, ROLES, signText } from '../src/rules'
import { OTHER, wrongUnit, check } from '../src/auth'
import { verify } from '../src/cert-core'
import type { RoleId, State } from '../src/types'
import { scope } from '../src/scope'
import { mayFile, sniff } from '../src/files'
import { enquire, WebError } from '../src/web'

export interface KV { get(k: string): Promise<string | null>; add(k: string, v: string): Promise<boolean>; set(k: string, v: string): Promise<void>; del(k: string): Promise<void> }
const P = 'dl-demo:', KEEP = 100 * 86_400 // seconds. Every change starts the 100 days again
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))

/* Every version is its own record. "add" fails when that version exists, so two people saving at once can never overwrite each other. */
async function save(kv: KV, rev: number, s: State) {
  if (!await kv.add(P + rev, JSON.stringify(s))) return false
  await kv.set(P + 'rev', String(rev)); if (rev > 5) await kv.del(P + (rev - 5)); return true
}
/* The photos of data that is gone leave as well. */
async function wipe(kv: KV, s: State) { for (const f of s.files || []) await kv.del(P + 'file:' + f.key) }
async function load(kv: KV, ahead = false): Promise<{ rev: number; s: State }> {
  let rev = Number(await kv.get(P + 'rev')) || 0
  if (ahead) while (await kv.get(P + (rev + 1))) rev++
  const raw = rev ? await kv.get(P + rev) : null, now = Date.now(), v = seed(now).v
  const old = raw ? JSON.parse(raw) as State : null, go = old?.v === v
  if (old && go && old.day >= dayKey(now)) return { rev, s: old }
  /* A new day goes on with the data of yesterday. Only a new version of the program starts with fresh samples. */
  const s = go ? tick(old!, now) : seed(now); if (await save(kv, rev + 1, s)) { if (old && !go) await wipe(kv, old); return { rev: rev + 1, s } }
  await wait(150); return load(kv, true)
}
/* A signed pass. The secret is made once and stays in the store, so it is never in the code. */
const enc = new TextEncoder(), b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const HOURS = 12
async function mac(kv: KV, text: string) {
  let k = await kv.get(P + 'key'); if (!k) { await kv.add(P + 'key', b64(crypto.getRandomValues(new Uint8Array(32)))); k = await kv.get(P + 'key') }
  const key = await crypto.subtle.importKey('raw', enc.encode(k!), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return b64(await crypto.subtle.sign('HMAC', key, enc.encode(text)))
}
async function issue(kv: KV, who: RoleId) { const t = `${who}.${Date.now() + HOURS * 3600e3}`; return `${t}.${await mac(kv, t)}` }
async function bearer(req: Request, kv: KV): Promise<RoleId | null> {
  const [who, end, sig, ...more] = (req.headers.get('authorization') || '').replace(/^Bearer /, '').split('.')
  if (!sig || more.length || !(Number(end) > Date.now()) || !ROLES.some(r => r.id === who)) return null
  const good = await mac(kv, `${who}.${end}`); let d = good.length ^ sig.length; for (let i = 0; i < good.length; i++) d |= good.charCodeAt(i) ^ (sig.charCodeAt(i) || 0)
  return d ? null : who as RoleId
}
/* Salaries leave the server only for the people who may open them. */
export const view = scope
const PARTS = ['lines', 'good', 'broken', 'cert', 'jwk', 'rows', 'marks', 'used', 'quotes', 'ok']
function clean(a: any) {
  if (!a || typeof a !== 'object' || Array.isArray(a) || typeof a.t !== 'string') return false
  return Object.entries(a).every(([k, v]) => v === null || typeof v === 'number' || typeof v === 'boolean' || (typeof v === 'string' && v.length <= (k === 'sig' ? 8000 : 600)) || (PARTS.includes(k) && typeof v === 'object'))
}
/* A photo or PDF. The content has its own record and a name nobody can guess, the list only points to it. */
const BLOB = P + 'file:'
async function store(kv: KV, who: RoleId, f: any): Promise<Response> {
  if (typeof f?.data !== 'string' || typeof f.ref !== 'string' || typeof f.name !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(f.data)) return json({ error: 'Not readable.' }, 400)
  const b = Uint8Array.from(atob(f.data), c => c.charCodeAt(0)), type = sniff(b); if (!type) return json({ error: 'Only photos and PDF files.' }, 415)
  const key = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join(''); let put = false
  for (let i = 0; i < 6; i++) {
    const { rev, s } = await load(kv, i > 1), now = Math.max(Date.now(), s.now); let next: State
    try { next = act(tick(s, now), who, { t: 'fileAdd', ref: f.ref, name: f.name, type, size: b.length, key }, now) } catch (e) { if (put) await kv.del(BLOB + key); return json({ error: e instanceof RuleError ? e.message : 'That step is not possible.', rev, state: view(s, who) }, 409) }
    if (!put) { await kv.add(BLOB + key, f.data); put = true }
    if (await save(kv, rev + 1, next)) return json({ rev: rev + 1, state: view(next, who) })
    await wait(60 + Math.random() * 160)
  }
  await kv.del(BLOB + key); return json({ error: 'Many people are saving at once. Try again.' }, 503)
}
export async function handle(req: Request, kv: KV | null): Promise<Response> {
  if (!kv) return json({ off: true }, 501)
  try {
    if (req.method === 'GET') {
      const who = await bearer(req, kv); if (!who) return json({ error: 'Please sign in again.' }, 401)
      const key = new URL(req.url).searchParams.get('file')
      if (key) {
        const { s } = await load(kv), f = s.files.find(x => x.key === key); if (!f || !mayFile(s, who, f.ref)) return json({ error: 'This file is not here.' }, 404)
        const data = await kv.get(BLOB + key); return data ? json({ type: f.type, data }) : json({ error: 'This file is not here any more.' }, 404)
      }
      const have = Number(new URL(req.url).searchParams.get('rev')) || 0
      if (have && Number(await kv.get(P + 'rev')) === have) return json({ rev: have })
      const x = await load(kv); return json({ rev: x.rev, state: view(x.s, who) })
    }
    if (req.method !== 'POST') return json({ error: 'Not allowed.' }, 405)
    const text = await req.text(); if (text.length > (text.startsWith('{"file":') ? 900_000 : 24_000)) return json({ error: 'That is too large.' }, 413)
    let b: any; try { b = JSON.parse(text) } catch { return json({ error: 'Not readable.' }, 400) }
    if (b?.login) {
      const id = check(b.login.user, b.login.pass); if (!id) { await wait(400); return json({ error: 'The user name or password is not right.' }, 403) }
      if (wrongUnit(id, b.login.unit)) return json({ error: OTHER }, 403)
      const x = await load(kv); return json({ who: id, token: await issue(kv, id), rev: x.rev, state: view(x.s, id) })
    }
    /* The only thing a visitor without an account can do: leave a request. Nothing from inside is sent back. */
    if (b?.enquiry) {
      for (let i = 0; i < 6; i++) {
        const { rev, s } = await load(kv, i > 1), now = Math.max(Date.now(), s.now); let next: State
        try { next = enquire(tick(s, now), b.enquiry, now) } catch (e) { return json({ error: e instanceof WebError ? e.message : 'This could not be sent.' }, 409) }
        if (await save(kv, rev + 1, next)) return json({ id: next.leads[0].id })
        await wait(60 + Math.random() * 160)
      }
      return json({ error: 'Many people are writing at once. Try again.' }, 503)
    }
    /* Who is acting comes from the signed pass, never from the message. */
    const who = await bearer(req, kv), a = b?.action; let gone = ''; if (!who) return json({ error: 'Please sign in again.' }, 401)
    if (b?.file) return await store(kv, who, b.file)
    if (!clean(a) || a.t === 'fileAdd') return json({ error: 'Not a valid step.' }, 400)
    for (let i = 0; i < 6; i++) {
      const { rev, s } = await load(kv, i > 1), now = Math.max(Date.now(), s.now)
      let next: State
      if (a.t === 'reset') { if (who !== 'ceo') return json({ error: 'Only the Chief Executive Officer can start the data again for everybody.', rev, state: view(s, who) }, 403); next = seed(Date.now()) }
      else {
        if (a.t === 'decide' && a.cert) {
          const r = s.reqs.find(x => x.id === a.id), k = s.keys.find(x => x.serial === a.cert.serial)
          if (!r || !k || !await verify(k.jwk, signText(r), String(a.cert.value))) return json({ error: 'The signature does not match this request. Open it again and sign.', rev, state: view(s, who) }, 409)
        }
        if (a.t === 'fileDel') gone = s.files.find(x => x.id === a.id)?.key || ''
        try { next = act(tick(s, now), who, a, now) } catch (e) { return json({ error: e instanceof RuleError ? e.message : 'That step is not possible.', rev, state: view(s, who) }, 409) }
      }
      if (await save(kv, rev + 1, next)) { if (gone) await kv.del(BLOB + gone); if (a.t === 'reset') await wipe(kv, s); return json({ rev: rev + 1, state: view(next, who) }) }
      await wait(60 + Math.random() * 160)
    }
    return json({ error: 'Many people are saving at once. Try again.' }, 503)
  } catch (e) { console.error(e); return json({ error: 'The shared data is not reachable.' }, 503) }
}

export function memory(): KV { const m = new Map<string, string>(); return { get: async k => m.get(k) ?? null, add: async (k, v) => !m.has(k) && !!m.set(k, v), set: async (k, v) => { m.set(k, v) }, del: async k => { m.delete(k) } } }
export function redis(url?: string, token?: string): KV | null {
  if (!url || !token) return null
  const run = async (...cmd: (string | number)[]) => { const r = await fetch(url, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(cmd) }); if (!r.ok) throw new Error('Store answered ' + r.status); return (await r.json() as { result: any }).result }
  return { get: k => run('GET', k), add: async (k, v) => (await run('SET', k, v, 'NX', 'EX', KEEP)) === 'OK', set: async (k, v) => { await run('SET', k, v) }, del: async k => { await run('DEL', k) } }
}
