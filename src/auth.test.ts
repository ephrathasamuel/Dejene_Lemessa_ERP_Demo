import { describe, expect, it } from 'vitest'
import { check, PASS, passOf, USER } from './auth'
import { ROLES, todos } from './rules'
import { seed } from './seed'
import { handle, memory, view } from '../server/api'
import type { RoleId } from './types'

const at = new Date(2026, 11, 28, 14, 0).getTime(), url = 'http://x/api/state'
const post = (kv: any, b: unknown, token = '') => handle(new Request(url, { method: 'POST', body: JSON.stringify(b), headers: token ? { authorization: 'Bearer ' + token } : {} }), kv).then(async r => ({ status: r.status, body: await r.json() as any }))
const get = (kv: any, token = '') => handle(new Request(url, { headers: token ? { authorization: 'Bearer ' + token } : {} }), kv).then(async r => ({ status: r.status, body: await r.json() as any }))
const enter = async (kv: any, id: RoleId) => (await post(kv, { login: { user: USER[id], pass: passOf(id) } })).body.token as string

describe('sign in', () => {
  it('gives every person one account of their own unit', () => {
    expect(new Set(Object.values(USER)).size).toBe(ROLES.length)
    for (const r of ROLES) { expect(check(USER[r.id].toUpperCase() + ' ', passOf(r.id))).toBe(r.id); for (const [u, p] of Object.entries(PASS)) if (u !== r.div) expect(check(USER[r.id], p)).toBe(null) }
    expect(check('nobody', PASS.central)).toBe(null); expect(check(undefined, undefined)).toBe(null)
  })
  it('refuses a wrong password, no pass and a changed pass', async () => {
    const kv = memory(); expect((await post(kv, { login: { user: 'ceo', pass: 'x' } })).status).toBe(403); expect((await get(kv)).status).toBe(401)
    const t = await enter(kv, 'seller'); expect((await get(kv, t)).status).toBe(200)
    const [, end, sig] = t.split('.'); expect((await get(kv, `ceo.${end}.${sig}`)).status).toBe(401); expect((await get(kv, `seller.${Number(end) + 1}.${sig}`)).status).toBe(401); expect((await get(kv, `seller.1.${sig}`)).status).toBe(401)
    expect((await get(memory(), t)).status).toBe(401)
  })
  it('refuses an account of another company, also with the right password', async () => { const kv = memory(), l = (unit: string) => post(kv, { login: { user: USER.cashier, pass: passOf('cashier'), unit } }); expect((await l('fitness')).status).toBe(403); expect((await l('fitness')).body.error).toMatch(/another company/); expect((await l('trading')).status).toBe(200) })
  it('takes the person from the pass, not from the message', async () => {
    const kv = memory(), t = await enter(kv, 'seller'), r = await post(kv, { who: 'hr', action: { t: 'payNew' } }, t); expect(r.status).toBe(409)
  })
  it('sends salaries only to the people who may see them', async () => {
    const s = seed(at); expect(view(s, 'hr').staff.length).toBeGreaterThan(0)
    for (const id of ['seller', 'pm', 'reception', 'store'] as RoleId[]) { const v = view(s, id); expect(v.staff).toEqual([]); expect(v.payruns.every(p => !p.rows.length)).toBe(true) }
    const kv = memory(); expect((await get(kv, await enter(kv, 'agent'))).body.state.staff).toEqual([])
  })
})
describe('to do list', () => {
  it('only points people to pages they may open', () => { const s = seed(at); for (const r of ROLES) for (const x of todos(s, r.id)) { expect(r.pages).toContain(x.to.split('?')[0]); expect(x.text && x.note && x.act).toBeTruthy() } })
  it('gives the warehouse its container and HR its salaries', () => { const s = seed(at); expect(todos(s, 'store').some(x => x.act === 'Count')).toBe(true); expect(todos(s, 'hr').some(x => x.id === 'pay')).toBe(true) })
})
