/* Sign in accounts of the demonstration. The passwords are shown on the sign in page on purpose, so they protect nothing real.
   In real use each person gets an own password, stored only as a hash on the server. */
import { role, ROLES } from './rules'
import type { Div, RoleId } from './types'

export type Unit = Div | 'central'
export const UNITS: Unit[] = ['central', 'trading', 'construction', 'fitness']
export const PASS: Record<Unit, string> = { central: 'central2027', trading: 'trading2027', construction: 'golden2027', fitness: 'fitness2027' }
export const USER: Record<RoleId, string> = {
  ceo: 'ceo', cfo: 'cfo', coo: 'coo', finance: 'finance', hr: 'hr',
  md_trading: 'trading.director', importer: 'trading.import', stock: 'trading.stock', dispatch: 'trading.dispatch', store: 'trading.warehouse', seller: 'trading.showroom1', seller2: 'trading.showroom2', showroom2: 'trading.floor2', seller3: 'trading.showroom3', showroom3: 'trading.floor3', seller4: 'trading.showroom4', showroom4: 'trading.floor4', seller5: 'trading.showroom5', showroom5: 'trading.floor5',
  md_construction: 'build.director', pm: 'build.project', engineer: 'build.site', agent: 'build.homes',
  md_fitness: 'fitness.director', reception: 'fitness.desk',
  fin_trading: 'trading.finance', fin_construction: 'build.finance', fin_fitness: 'fitness.finance', book_trading: 'trading.books', book_construction: 'build.books', book_fitness: 'fitness.books',
  cashier_construction: 'build.cash', cashier_fitness: 'fitness.cash', showroom: 'trading.floor1', collector: 'trading.credit', qs: 'build.measure', purchaser: 'build.buyer', foreman: 'build.foreman', sales_head: 'build.sales',
  sup_fitness: 'fitness.shift', attendant: 'fitness.floor', bath: 'fitness.bath',
  acct_trading: 'trading.accounts', cashier: 'trading.cash', acct_construction: 'build.accounts', site_store: 'build.store', timekeeper: 'build.time',
  acct_fitness: 'fitness.accounts', trainer: 'fitness.trainer', therapist: 'fitness.spa',
}
export const passOf = (id: RoleId) => PASS[role(id).div]
export function check(user: unknown, pass: unknown): RoleId | null {
  const u = String(user ?? '').trim().toLowerCase(), r = ROLES.find(x => USER[x.id] === u)
  return r && String(pass ?? '') === passOf(r.id) ? r.id : null
}
/* A person signs in to the own company only. Said only after the password was right. */
export const OTHER = 'This account belongs to another company. Choose your own company first.'
export const wrongUnit = (id: RoleId, unit: unknown) => unit !== undefined && unit !== role(id).div
