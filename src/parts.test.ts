import { describe, expect, it } from 'vitest'
import { here, monthly, ofDiv, unlabelled, wearNow, worth } from './assets'
import { bal, checks, payStaff } from './books'
import { code128, ean13, findCode, isEan, PATTERNS, readPicture, readRow } from './codes'
import { act } from './engine'
import { DAILY, mayFile, sniff } from './files'
import { balance, count, earned, decider, maySay, meIn, next, offPay, person, unpaidDays, working } from './leave'
import { cashOf, dayKey, ROLES, todos } from './rules'
import { scope } from './scope'
import { seed } from './seed'
import type { RoleId, State } from './types'
import { handle, memory, type KV } from '../server/api'
import { passOf, USER } from './auth'

const at = new Date(2026, 11, 26, 11).getTime(), S = () => seed(at), go = (s: State, who: RoleId, a: any, t = at) => { act(scope(s, who), who, a, t); return act(s, who, a, t) }, no = (s: State, who: RoleId, a: any, m: RegExp) => expect(() => act(s, who, a, at)).toThrow(m)
const agree = (s: State) => { for (const c of checks(s)) expect(Math.abs(c.books - c.work), c.name).toBeLessThan(1) }

describe('equipment', () => {
  it('the register and the books say the same from the first day', () => { const s = S(); agree(s); for (const d of ['trading', 'construction', 'fitness'] as const) { expect(bal(s, d, '1510')).toBe(-ofDiv(s, d).reduce((a, x) => a + x.worn, 0)); expect(ofDiv(s, d).every(a => a.worn >= 0 && worth(a) >= 0)).toBe(true) } })
  it('a bill becomes labels, and the pieces add up to the bill', () => {
    let s = S(); const p = unlabelled(s, 'fitness')[0], a = { t: 'assetNew', bill: p.id, name: 'Rowing machine', kind: 'gym', place: 'Gym floor', keeper: 'Kaleab T.', life: 84, pieces: 3 }
    no(s, 'acct_trading', a, /this company/); no(s, 'book_fitness', a, /accountant/); no(s, 'acct_fitness', { ...a, kind: 'constructor' }, /kind/)
    s = go(s, 'acct_fitness', a); const n = s.assets.filter(x => x.bill === p.id); expect(n.length).toBe(3); expect(n.reduce((x, y) => x + y.cost, 0)).toBe(p.net); agree(s); no(s, 'acct_fitness', a, /already/); expect(wearNow(n[0], at)).toBe(0)
  })
  it('wear is written once a month, for the own company, and stops at zero', () => {
    let s = S(); no(s, 'acct_trading', { t: 'depRun', div: 'fitness' }, /this company/); const old = s.assets.find(a => worth(a) === 0)!; expect(old).toBeTruthy(); expect(wearNow(old, at)).toBe(0)
    const was = bal(s, 'trading', '5300'), t = ofDiv(s, 'trading').reduce((n, a) => n + wearNow(a, at), 0); s = go(s, 'acct_trading', { t: 'depRun', div: 'trading' }); expect(bal(s, 'trading', '5300') - was).toBe(t); agree(s); no(s, 'fin_trading', { t: 'depRun', div: 'trading' }, /already/)
    for (const a of s.assets) expect(a.worn).toBeLessThanOrEqual(a.cost); expect(monthly(s.assets[0])).toBeGreaterThan(0)
  })
  it('selling needs the head, a large one also the CFO, then books, VAT and money follow', () => {
    let s = S(); const a = s.assets.find(x => x.name === 'Pickup')!; no(s, 'store', { t: 'assetOut', id: a.id, how: 'sold', price: 5, to: 'Somebody', why: 'old car' }, /accountant/)
    s = go(s, 'acct_trading', { t: 'assetOut', id: a.id, how: 'sold', price: 2_900_000, to: 'Sample Car Buyer', why: 'Too small now' }); const q = s.reqs[0]; expect(q.steps.map(x => x.role)).toEqual(['md_trading', 'cfo']); no(s, 'acct_trading', { t: 'assetOut', id: a.id, how: 'gone', why: 'twice over' }, /leaving/)
    s = go(s, 'md_trading', { t: 'decide', id: q.id, how: 'approve' }); expect(s.assets.find(x => x.id === a.id)!.status).toBe('asked'); const cash = cashOf(s, 'trading'); s = go(s, 'cfo', { t: 'decide', id: q.id, how: 'approve' })
    expect(cashOf(s, 'trading') - cash).toBe(3_335_000); expect(here(s.assets.find(x => x.id === a.id)!)).toBe(false); expect(bal(s, 'trading', '4300')).toBe(-(2_900_000 - worth(a))); agree(s)
  })
  it('a no brings the machine back, another company asks its own head', () => { let s = go(S(), 'fin_fitness', { t: 'assetOut', id: 'FA 123', how: 'gone', why: 'Broken for good' }); expect(s.reqs[0].steps[0].role).toBe('md_fitness'); s = go(s, 'md_fitness', { t: 'decide', id: s.reqs[0].id, how: 'reject', note: 'Repair it first' }); expect(s.assets.find(a => a.id === 'FA 123')!.status).toBe('use') })
  it('leaves the server only for the own company', () => { const s = S(); expect(scope(s, 'acct_fitness').assets.every(a => a.div === 'fitness')).toBe(true); expect(scope(s, 'seller').assets).toEqual([]); expect(scope(s, 'cfo').assets.length).toBe(s.assets.length); expect(scope(s, 'hr').assets).toEqual([]) })
})

describe('days off', () => {
  const day = (n: number) => { let d = next(dayKey(at), n); while (!working(d)) d = next(d); return d }
  it('sample data follows the rules', () => { const s = S(); expect(s.people.length).toBe(s.staff.length + ROLES.filter(r => !s.staff.some(e => e.name === r.person)).length); for (const r of ROLES) expect(meIn(s, r.id)?.name).toBe(r.person); for (const l of s.leaves) { expect(count(l.kind, l.from, l.to)).toBe(l.days); expect(l.days).toBeGreaterThan(0) } for (const p of s.people) expect(balance(s, p).left).toBeGreaterThanOrEqual(0) })
  it('16 days after one year, then one more for every two years', () => { const p = (y: number) => ({ id: 'x', name: 'x', job: 'x', div: 'trading' as const, used: 0, from: new Date(2026 - y, 11, 26, 9).getTime() }); expect([0, 1, 2, 3, 5, 9].map(y => earned(p(y), at))).toEqual([0, 16, 16, 17, 18, 20]) })
  it('Sundays and holidays are free', () => { expect(working('2026-12-27')).toBe(false); expect(count('annual', '2027-01-04', '2027-01-10')).toBe(5); expect(count('sick', '2027-01-04', '2027-01-10')).toBe(7) })
  it('ask, decide, take back', () => {
    let s = S(); const a = { t: 'leaveAsk', kind: 'annual', from: day(20), to: day(20) }; s = go(s, 'store', a); const l = s.leaves[0]; expect(decider(person(s, l.who)!)).toBe('stock'); no(s, 'store', { t: 'leaveSay', id: l.id, yes: true }, /not wait/); no(s, 'md_trading', { t: 'leaveSay', id: l.id, yes: true }, /not wait/); no(s, 'stock', { t: 'leaveSay', id: l.id, yes: false }, /why/)
    expect(todos(s, 'stock').some(x => x.id === l.id)).toBe(true); no(s, 'store', a, /cross/); s = go(s, 'stock', { t: 'leaveSay', id: l.id, yes: true }); const b = balance(s, meIn(s, 'store')!); expect(b.took).toBe(meIn(s, 'store')!.used + 1); no(s, 'dispatch', { t: 'leaveBack', id: l.id }, /Only the person/); s = go(s, 'store', { t: 'leaveBack', id: l.id }); expect(balance(s, meIn(s, 'store')!).took).toBe(b.took - 1)
  })
  it('refuses what is not allowed', () => { const s = S(), g = s.people.find(p => p.job === 'Site guard')!; no(s, 'store', { t: 'leaveAsk', who: g.id, kind: 'annual', from: day(3), to: day(3) }, /only for yourself/); no(s, 'store', { t: 'leaveAsk', kind: 'toString', from: day(3), to: day(3) }, /kind/); no(s, 'store', { t: 'leaveAsk', kind: 'annual', from: day(3), to: next(day(3), 60) }, /are left/); no(s, 'store', { t: 'leaveAsk', kind: 'paternity', from: day(3), to: next(day(3), 5) }, /at most 3/); no(s, 'store', { t: 'leaveAsk', kind: 'annual', from: '2026-13-01', to: '2026-13-02' }, /last day/); no(s, 'store', { t: 'leaveAsk', kind: 'annual', from: next(dayKey(at), -1), to: day(1) }, /today/); no(s, 'store', { t: 'leaveAsk', kind: 'annual', from: '2026-12-27', to: '2026-12-27' }, /free anyway/) })
  it('HR enters for people without an account, the head decides', () => { let s = S(); const g = s.people.filter(p => p.job === 'Loader')[2]; s = go(s, 'hr', { t: 'leaveAsk', who: g.id, kind: 'sick', from: day(1), to: day(1) }); expect(maySay(s, s.leaves[0], 'md_trading')).toBe(true); expect(maySay(s, s.leaves[0], 'hr')).toBe(false) })
  it('the stand in answers, and never for the own days', () => { let s = go(S(), 'ceo', { t: 'standin', to: 'md_trading' }); s = go(s, 'md_fitness', { t: 'leaveAsk', kind: 'annual', from: day(30), to: day(30) }); expect(maySay(s, s.leaves[0], 'md_trading')).toBe(true); s = go(s, 'md_trading', { t: 'leaveAsk', kind: 'annual', from: day(31), to: day(31) }); expect(maySay(s, s.leaves[0], 'md_trading')).toBe(false) })
  it('days without pay come off the salary once', () => {
    let s = S(); const l = s.leaves.find(x => x.kind === 'unpaid')!, m = '2026-12'; expect(unpaidDays(s, l.who, '2026-12-31')).toBe(3); const e = s.staff.find(x => x.id === l.who)!, r = payStaff(s, m).find(x => x.id === l.who)!; expect(r.off).toBe(3); expect(r.absent).toBe(Math.round(e.basic / 26 * (e.absent + 3)))
    const sick = s.leaves.find(x => x.kind === 'sick')!; expect(unpaidDays(s, sick.who, sick.from)).toBe(0); expect(unpaidDays(s, sick.who, '2026-12-31')).toBeGreaterThan(3)
    s = go(s, 'hr', { t: 'payNew' }); expect(offPay(s, l.who, m)).toBe(0); expect(offPay(s, l.who, m, s.payruns[0].id)).toBe(3); expect(offPay(s, l.who, '2027-01')).toBe(0)
  })
  it('a manager further up sees only that somebody is away', () => { const s = S(), v = scope(s, 'md_construction'), g = s.leaves.find(l => l.kind === 'sick')!; expect(v.leaves.find(l => l.id === g.id)!.kind).toBe('sick'); const c = scope(s, 'ceo').leaves.find(l => l.id === g.id)!; expect(c.kind).toBe('away'); expect(c.note).toBe(''); const own = scope(s, 'seller2'); expect(own.people.map(p => p.role)).toEqual(['seller2']); expect(own.leaves.every(l => l.who === own.people[0].id)).toBe(true); expect(scope(s, 'hr').people.length).toBe(s.people.length) })
})

describe('bar codes', () => {
  const row = (w: number[], u: number, soft = 0) => { const px: number[] = []; const all = [12, ...w, 12]; let pos = 0; const edges: number[] = []; for (const x of all) { pos += x * u; edges.push(pos) } const n = Math.ceil(pos), v = (x: number) => { let i = 0; while (i < edges.length && x >= edges[i]) i++; return i % 2 ? 30 : 225 }; for (let i = 0; i < n; i++) { let a = 0; for (let k = 0; k < 8; k++) a += v(i + k / 8); px.push(a / 8) } return soft ? px.map((_, i) => { let a = 0, c = 0; for (let j = -soft; j <= soft; j++) if (px[i + j] !== undefined) { a += px[i + j]; c++ } return a / c }) : px }
  it('has 106 different patterns of eleven', () => { expect(PATTERNS.length).toBe(106); expect(new Set(PATTERNS).size).toBe(106); for (const p of PATTERNS) expect([...p].reduce((a, c) => a + Number(c), 0)).toBe(11) })
  it('reads every item and machine label, both ways round, sharp and soft', () => { const s = S(); for (const t of [...s.skus.map(k => k.id), ...s.assets.map(a => a.id)]) for (const u of [1.7, 2, 2.6, 3.3]) { const r = row(code128(t), u); expect(readRow(r), `${t} ${u}`).toBe(t); expect(readRow([...r].reverse())).toBe(t); if (u > 2.4) expect(readRow(row(code128(t), u, 1)), `soft ${t}`).toBe(t) } })
  it('reads the factory code', () => { for (const k of S().skus) if (k.ean) { expect(isEan(k.ean)).toBe(true); expect(ean13(k.ean).reduce((a, b) => a + b, 0)).toBe(95); expect(readRow(row(ean13(k.ean), 2.3))).toBe(k.ean); expect(readRow(row(ean13(k.ean), 3).reverse())).toBe(k.ean) } expect(readRow(row(ean13('4006381333931'), 2))).toBe('4006381333931') })
  it('never invents a code', () => { let x = 7; const r = () => (x = (x * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 1500; i++) expect(readRow(Array.from({ length: 500 }, () => r() * 255))).toBeNull(); for (let i = 0; i < 800; i++) expect(readRow(row(Array.from({ length: 60 }, () => 1 + Math.floor(r() * 4)), 2))).toBeNull() })
  it('reads a picture held sideways', () => { const r = row(code128('FA 110'), 2), w = 80, h = r.length, d = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) d[(y * w + x) * 4 + c] = r[y]; expect(readPicture(d, w, h)).toBe('FA 110') })
  it('finds items and machines, and learns one code for one item', () => { let s = S(); expect((findCode(s, 'ppr25') as any).sku.id).toBe('PPR25'); expect((findCode(s, '2000000000251') as any).sku.id).toBe('PPR25'); expect((findCode(s, 'fa-103') as any).asset.id).toBe('FA 103'); expect(findCode(s, '2000000000258')).toBeNull(); no(s, 'stock', { t: 'eanSet', sku: 'PPR20', ean: '2000000000251' }, /belongs/); no(s, 'stock', { t: 'eanSet', sku: 'PPR20', ean: '4006381333932' }, /complete/); no(s, 'seller', { t: 'eanSet', sku: 'PPR20', ean: '4006381333931' }, /Only/); s = go(s, 'store', { t: 'eanSet', sku: 'PPR20', ean: '4006381333931' }); expect((findCode(s, '4006381333931') as any).sku.id).toBe('PPR20') })
})

describe('files', () => {
  const jpg = (n = 200) => { const b = new Uint8Array(n); b.set([0xff, 0xd8, 0xff, 0xe0]); return btoa(String.fromCharCode(...b)) }
  const call = async (kv: KV, token: string, body?: any, q = '') => { const r = await handle(new Request('http://x/api/state' + q, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + token }, body: body && JSON.stringify(body) }), kv); return { status: r.status, body: await r.json() as any } }
  const enter = async (kv: KV, id: RoleId) => (await call(kv, '', { login: { user: USER[id], pass: passOf(id) } })).body.token as string
  it('knows a photo from a page', () => { expect(sniff(new TextEncoder().encode('<html><script>'))).toBeNull(); expect(sniff(new TextEncoder().encode('%PDF-1.7'))).toBe('application/pdf') })
  it('stays with the people who can open the paper', () => { const s = S(), leave = s.leaves.find(l => l.kind === 'sick')!.id; expect(mayFile(s, 'acct_trading', 'BI 201')).toBe(true); expect(mayFile(s, 'acct_fitness', 'BI 201')).toBe(false); expect(mayFile(s, 'store', 'BI 201')).toBe(false); expect(mayFile(s, 'store', 'SO 75')).toBe(true); expect(mayFile(s, 'ceo', leave)).toBe(false); expect(mayFile(s, 'hr', leave)).toBe(true); expect(mayFile(s, 'ceo', 'nothing')).toBe(false) })
  it('goes up, comes down only for the right people, and is removed with its content', async () => {
    const kv = memory(), a = await enter(kv, 'acct_trading'), b = await enter(kv, 'store'), up = await call(kv, a, { file: { ref: 'BI 201', name: '../bill <1>.jpg', data: jpg() } }); expect(up.status).toBe(200); const f = up.body.state.files[0]; expect(f.type).toBe('image/jpeg'); expect(f.name).not.toMatch(/[<>/]/)
    expect((await call(kv, a, undefined, '?file=' + f.key)).body.data).toBe(jpg()); expect((await call(kv, b, undefined, '?file=' + f.key)).status).toBe(404); expect((await call(kv, '', undefined, '?file=' + f.key)).status).toBe(401); expect((await call(kv, b)).body.state.files).toEqual([])
    expect((await call(kv, b, { file: { ref: 'BI 201', name: 'x', data: jpg() } })).status).toBe(409); expect((await call(kv, a, { file: { ref: 'BI 201', name: 'x', data: btoa('<html><body>hello') } })).status).toBe(415); expect((await call(kv, a, { action: { t: 'fileAdd', ref: 'BI 201', name: 'x', type: 'image/jpeg', size: 5, key: 'a'.repeat(32) } })).status).toBe(400)
    const m = await enter(kv, 'md_trading'); expect((await call(kv, m, { action: { t: 'fileDel', id: f.id } })).status).toBe(409); expect((await call(kv, a, { action: { t: 'fileDel', id: f.id } })).body.state.files).toEqual([]); expect(await kv.get('dl-demo:file:' + f.key)).toBeNull()
  })
  it('refuses what is too large and too many', async () => { const kv = memory(), a = await enter(kv, 'acct_trading'); expect((await call(kv, a, { file: { ref: 'BI 201', name: 'x', data: 'A'.repeat(1_000_000) } })).status).toBe(413); expect((await call(kv, a, { action: { t: 'x', note: 'A'.repeat(30_000) } })).status).toBe(413); let s = S(); for (let i = 0; i < 12; i++) s = go(s, 'acct_trading', { t: 'fileAdd', ref: 'BI 201', name: 'x', type: 'image/png', size: 9, key: i.toString(16).padStart(32, '0') }); no(s, 'acct_trading', { t: 'fileAdd', ref: 'BI 201', name: 'x', type: 'image/png', size: 9, key: 'f'.repeat(32) }, /At most 12/); expect(DAILY).toBeLessThan(200) })
  it('stays once somebody agreed', () => { let s = go(S(), 'acct_trading', { t: 'assetOut', id: 'FA 101', how: 'gone', why: 'Burned down' }); const q = s.reqs[0]; s = go(s, 'acct_trading', { t: 'fileAdd', ref: q.id, name: 'police.pdf', type: 'application/pdf', size: 9, key: 'a'.repeat(32) }); s = go(s, 'md_trading', { t: 'decide', id: q.id, how: 'approve' }); no(s, 'acct_trading', { t: 'fileDel', id: s.files[0].id }, /already agreed/) })
})
