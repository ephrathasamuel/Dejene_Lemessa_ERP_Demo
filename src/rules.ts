import { ranFor, ready, unlabelled } from './assets'
import { at as dayAt, kindName, maySay, person } from './leave'
import { LEAD, waitingWeb } from './web'
import { askWhom, overOf, pagesOf, START } from './control'
import { TAX, taxWork } from './tax'
import { payMonth } from './books'
import { DESK, figures, forOrders, roadGoods, stage } from './flow'
import type { Boq, Control, Div, Member, Req, ReqType, Role, RoleId, Sale, Shipment, State, Step, Unit } from './types'

export const HOUR = 3600e3
export const DAY = 24 * HOUR
export const VAT = 0.15

export const DIV: Record<Div, { name: string; short: string; color: string }> = {
  trading: { name: 'Trading', short: 'Trading', color: 'var(--trading)' },
  construction: { name: 'Construction and Real Estate', short: 'Construction', color: 'var(--construction)' },
  fitness: { name: 'Fitness and Spa', short: 'Fitness', color: 'var(--fitness)' },
}

const books = ['/accounts', '/payroll', '/invoices', '/bank']
const central = ['/central', '/approvals', '/tasks', '/finance', '/audit', ...books]
const trading = ['/trading', '/orders', '/dispatch', '/inventory', '/stock', '/imports', '/sales']
const construction = ['/project', '/site', '/units']
const fitness = ['/members', '/spa']
export const ROLES: Role[] = [
  { id: 'ceo', title: 'Chief Executive Officer', person: 'Selam T.', div: 'central', job: 'Sees all three divisions, signs the largest requests', home: '/central', pages: [...central, ...trading, ...construction, ...fitness, '/trail', '/control'] },
  { id: 'cfo', title: 'Chief Financial Officer', person: 'Henok A.', div: 'central', job: 'Money, limits and balances across the companies', home: '/central', pages: [...central, ...trading, ...construction, ...fitness, '/trail'] },
  { id: 'coo', title: 'Chief Operating Officer', person: 'Marta G.', div: 'central', job: 'Follows shipments, sites and daily operations', home: '/central', pages: ['/central', '/approvals', '/tasks', ...trading, ...construction, ...fitness, '/trail'] },
  { id: 'finance', title: 'Group Finance Officer', person: 'Tigist N.', div: 'central', job: 'Compares the companies and settles what they owe each other', home: '/finance', pages: ['/finance', '/accounts', '/payroll', '/invoices', '/bank', '/approvals', '/tasks', '/trail'] },
  { id: 'hr', title: 'HR and Payroll Officer', person: 'Saron M.', div: 'central', job: 'Staff list, overtime, absence and monthly pay', home: '/payroll', pages: ['/payroll', '/approvals', '/tasks'] },
  { id: 'md_trading', title: 'Managing Director, Trading', person: 'Yonas B.', div: 'trading', job: 'Imports, stock and showroom results', home: '/head', pages: ['/head', '/trading', '/orders', '/dispatch', '/inventory', '/approvals', '/tasks', '/stock', '/imports', '/sales', '/accounts', '/invoices', '/trail', '/control'] },
  { id: 'fin_trading', title: 'Finance Head, Trading', person: 'Elias T.', div: 'trading', job: 'Pays the bills, checks the cashiers and the bank', home: '/fin', pages: ['/fin', '/trading', '/orders', '/desk', '/accounts', '/invoices', '/bank', '/approvals', '/tasks', '/sales', '/stock', '/trail'] },
  { id: 'acct_trading', title: 'Accountant, Trading', person: 'Mekdes L.', div: 'trading', job: 'Checks papers, writes the books and closes the month', home: '/desk', pages: ['/desk', '/accounts', '/invoices', '/bank', '/tasks', '/trail'] },
  { id: 'book_trading', title: 'Bookkeeper, Trading', person: 'Bruk D.', div: 'trading', job: 'Types bills and files receipts', home: '/entry', pages: ['/entry', '/tasks', '/trail'] },
  { id: 'cashier', title: 'Cashier, Showroom 1', person: 'Nardos W.', div: 'trading', job: 'Pays small costs and counts the drawer', home: '/till', pages: ['/till', '/tasks'] },
  { id: 'collector', title: 'Credit and Collection Officer', person: 'Fikirte H.', div: 'trading', job: 'Calls late customers and takes their payments', home: '/collect', pages: ['/collect', '/orders', '/sales', '/tasks'] },
  { id: 'showroom', title: 'Showroom Supervisor, Showroom 1', person: 'Robel A.', div: 'trading', job: 'Sales target, discounts, shelves and the team', home: '/floor', pages: ['/floor', '/orders', '/sales', '/stock', '/approvals', '/tasks', '/control'] },
  { id: 'seller', title: 'Showroom Sales, Showroom 1', person: 'Hana S.', div: 'trading', job: 'Writes proformas, sends orders to the warehouse and closes the cash', home: '/orders', pages: ['/orders', '/sales', '/stock', '/invoices', '/approvals', '/tasks'] },
  { id: 'showroom2', title: 'Showroom Supervisor, Showroom 2', person: 'Biniam S.', div: 'trading', job: 'Sales target, discounts, shelves and cash to the bank', home: '/floor', pages: ['/floor', '/orders', '/sales', '/stock', '/approvals', '/tasks', '/control'] },
  { id: 'seller2', title: 'Showroom Sales, Showroom 2', person: 'Rahel M.', div: 'trading', job: 'Counter sales, proformas and the drawer', home: '/orders', pages: ['/orders', '/sales', '/stock', '/invoices', '/approvals', '/tasks'] },
  { id: 'showroom3', title: 'Showroom Supervisor, Showroom 3', person: 'Feven T.', div: 'trading', job: 'Sales target, discounts, shelves and cash to the bank', home: '/floor', pages: ['/floor', '/orders', '/sales', '/stock', '/approvals', '/tasks', '/control'] },
  { id: 'seller3', title: 'Showroom Sales, Showroom 3', person: 'Abel G.', div: 'trading', job: 'Counter sales, proformas and the drawer', home: '/orders', pages: ['/orders', '/sales', '/stock', '/invoices', '/approvals', '/tasks'] },
  { id: 'showroom4', title: 'Showroom Supervisor, Showroom 4', person: 'Dereje A.', div: 'trading', job: 'Sales target, discounts, shelves and cash to the bank', home: '/floor', pages: ['/floor', '/orders', '/sales', '/stock', '/approvals', '/tasks', '/control'] },
  { id: 'seller4', title: 'Showroom Sales, Showroom 4', person: 'Lidya B.', div: 'trading', job: 'Counter sales, proformas and the drawer', home: '/orders', pages: ['/orders', '/sales', '/stock', '/invoices', '/approvals', '/tasks'] },
  { id: 'showroom5', title: 'Showroom Supervisor, Showroom 5', person: 'Marta W.', div: 'trading', job: 'Sales target, discounts, shelves and cash to the bank', home: '/floor', pages: ['/floor', '/orders', '/sales', '/stock', '/approvals', '/tasks', '/control'] },
  { id: 'seller5', title: 'Showroom Sales, Showroom 5', person: 'Yohannes D.', div: 'trading', job: 'Counter sales, proformas and the drawer', home: '/orders', pages: ['/orders', '/sales', '/stock', '/invoices', '/approvals', '/tasks'] },
  { id: 'store', title: 'Warehouse Keeper', person: 'Abebe M.', div: 'trading', job: 'Receives, picks and protects the goods', home: '/dispatch', pages: ['/dispatch', '/orders', '/stock', '/inventory', '/imports', '/approvals', '/tasks'] },
  { id: 'stock', title: 'Inventory Controller', person: 'Liya G.', div: 'trading', job: 'Figures, stock cards, tile lots, counts and what to order', home: '/inventory', pages: ['/inventory', '/orders', '/stock', '/imports', '/tasks'] },
  { id: 'dispatch', title: 'Dispatch Officer', person: 'Henok F.', div: 'trading', job: 'Loads the trucks, sends them out and brings back the signed slip', home: '/dispatch', pages: ['/dispatch', '/orders', '/stock', '/tasks'] },
  { id: 'importer', title: 'Import Officer', person: 'Kidus Z.', div: 'trading', job: 'Orders, shipping papers and customs', home: '/imports', pages: ['/imports', '/inventory', '/stock', '/approvals', '/tasks'] },
  { id: 'md_construction', title: 'Managing Director, Construction', person: 'Rahel D.', div: 'construction', job: 'Project cost, contractors and apartment sales', home: '/head', pages: ['/head', '/project', '/site', '/units', '/sitestore', '/attendance', '/approvals', '/tasks', '/accounts', '/invoices', '/trail', '/control'] },
  { id: 'fin_construction', title: 'Finance Head, Construction', person: 'Aster B.', div: 'construction', job: 'Pays bills and contractors, checks the cash and the bank', home: '/fin', pages: ['/fin', '/desk', '/accounts', '/invoices', '/bank', '/approvals', '/tasks', '/units', '/trail'] },
  { id: 'acct_construction', title: 'Accountant, Construction', person: 'Girma F.', div: 'construction', job: 'Checks papers and day wages, writes the books', home: '/desk', pages: ['/desk', '/accounts', '/invoices', '/bank', '/attendance', '/tasks', '/trail'] },
  { id: 'book_construction', title: 'Bookkeeper, Construction', person: 'Mihret S.', div: 'construction', job: 'Types bills and files receipts', home: '/entry', pages: ['/entry', '/tasks', '/trail'] },
  { id: 'cashier_construction', title: 'Cashier, Construction', person: 'Tsion M.', div: 'construction', job: 'Small site costs from the office cash', home: '/till', pages: ['/till', '/tasks'] },
  { id: 'pm', title: 'Project Manager', person: 'Samuel W.', div: 'construction', job: 'Checks progress and site requests', home: '/project', pages: ['/project', '/site', '/sitestore', '/attendance', '/approvals', '/tasks'] },
  { id: 'engineer', title: 'Site Engineer', person: 'Dawit L.', div: 'construction', job: 'Daily report and material requests', home: '/site', pages: ['/site', '/approvals', '/tasks'] },
  { id: 'qs', title: 'Quantity Surveyor', person: 'Yared K.', div: 'construction', job: 'Measures finished work and prepares contractor payments', home: '/measure', pages: ['/measure', '/project', '/approvals', '/tasks'] },
  { id: 'foreman', title: 'Site Foreman', person: 'Tesfaye G.', div: 'construction', job: 'Plans the teams and reports what was finished', home: '/crewplan', pages: ['/crewplan', '/tasks'] },
  { id: 'purchaser', title: 'Purchaser', person: 'Binyam E.', div: 'construction', job: 'Collects offers and buys what the site asked for', home: '/buy', pages: ['/buy', '/tasks'] },
  { id: 'site_store', title: 'Site Storekeeper', person: 'Tadesse H.', div: 'construction', job: 'Receives and gives out materials on the site', home: '/sitestore', pages: ['/sitestore', '/tasks'] },
  { id: 'timekeeper', title: 'Timekeeper', person: 'Alemu B.', div: 'construction', job: 'Marks the day workers and their extra hours', home: '/attendance', pages: ['/attendance', '/tasks'] },
  { id: 'sales_head', title: 'Sales Manager, Golden Palace', person: 'Eden W.', div: 'construction', job: 'Agents, reservations and late buyers', home: '/homes', pages: ['/homes', '/units', '/approvals', '/tasks', '/control'] },
  { id: 'agent', title: 'Sales Agent, Golden Palace', person: 'Liya F.', div: 'construction', job: 'Holds, reservations and buyer payments', home: '/units', pages: ['/units', '/approvals', '/tasks'] },
  { id: 'md_fitness', title: 'Managing Director, Fitness', person: 'Bethel K.', div: 'fitness', job: 'Members, bookings and income', home: '/head', pages: ['/head', '/members', '/spa', '/approvals', '/tasks', '/accounts', '/invoices', '/trail', '/control'] },
  { id: 'fin_fitness', title: 'Finance Head, Fitness', person: 'Dagim F.', div: 'fitness', job: 'Pays the bills, checks the cashier and the bank', home: '/fin', pages: ['/fin', '/desk', '/accounts', '/invoices', '/bank', '/approvals', '/tasks', '/trail'] },
  { id: 'acct_fitness', title: 'Accountant, Fitness', person: 'Sosina A.', div: 'fitness', job: 'Checks papers, writes the books and closes the month', home: '/desk', pages: ['/desk', '/accounts', '/invoices', '/bank', '/tasks', '/trail'] },
  { id: 'book_fitness', title: 'Bookkeeper, Fitness', person: 'Hiwot N.', div: 'fitness', job: 'Types bills and files receipts', home: '/entry', pages: ['/entry', '/tasks', '/trail'] },
  { id: 'cashier_fitness', title: 'Cashier, No.1 Fitness', person: 'Selamawit D.', div: 'fitness', job: 'Takes payments and counts the drawer', home: '/till', pages: ['/till', '/tasks'] },
  { id: 'sup_fitness', title: 'Gym and Spa Supervisor', person: 'Kaleab T.', div: 'fitness', job: 'The shift, faults, products and complaints', home: '/shift', pages: ['/shift', '/members', '/spa', '/approvals', '/tasks', '/control'] },
  { id: 'reception', title: 'Reception, No.1 Fitness', person: 'Meron A.', div: 'fitness', job: 'Check in, renewals and spa bookings', home: '/members', pages: ['/members', '/spa', '/invoices', '/approvals', '/tasks'] },
  { id: 'trainer', title: 'Trainer, No.1 Fitness', person: 'Natnael G.', div: 'fitness', job: 'Member check ups and classes', home: '/coach', pages: ['/coach', '/tasks'] },
  { id: 'therapist', title: 'Spa Therapist', person: 'Senait M.', div: 'fitness', job: 'Treatments of the day and the products used', home: '/room', pages: ['/room', '/tasks'] },
  { id: 'bath', title: 'Moroccan Bath Specialist', person: 'Rediet A.', div: 'fitness', job: 'Baths of the day and the products used', home: '/room', pages: ['/room', '/tasks'] },
  { id: 'attendant', title: 'Gym and Spa Attendant', person: 'Mulugeta Y.', div: 'fitness', job: 'Rounds, towels, sauna and steam', home: '/rounds', pages: ['/rounds', '/tasks'] },
]
/* Whoever keeps the books or the salaries also has the tax reports, and everybody can look back at the past days. */
for (const r of ROLES) { const i = Math.max(r.pages.indexOf('/accounts'), r.pages.indexOf('/payroll')); if (i >= 0) r.pages.splice(i + 1, 0, '/taxes'); r.pages.push('/history') }
/* Everybody asks for days off. Equipment is for those who keep the books and the head of the company. */
for (const r of ROLES) { r.pages = [...r.pages, '/leave']; if (['ceo', 'cfo', 'coo', 'finance'].includes(r.id) || /^(md|fin|acct)_/.test(r.id)) r.pages.push('/assets') }
/* The same job stands in five showrooms. base() is the job, locOf() is the place. */
export const base = (id: RoleId | null | undefined) => (id || '').replace(/^(seller|showroom)[2-5]$/, '$1') as RoleId
export const locOf = (id: RoleId | null | undefined) => 'sr' + ((id || '').match(/^(?:seller|showroom)([2-5])$/)?.[1] || '1')
export const role = (id: RoleId) => ROLES.find(r => r.id === id)!
export const EXECS: RoleId[] = ['ceo', 'cfo', 'coo', 'md_trading', 'md_construction', 'md_fitness']

/* Locations. Showroom names are placeholders until the client sends the real ones. */
export const LOCS: Record<string, string> = { wh: 'Main warehouse', sr1: 'Showroom 1', sr2: 'Showroom 2', sr3: 'Showroom 3', sr4: 'Showroom 4', sr5: 'Showroom 5' }
export const SHOWROOMS = ['sr1', 'sr2', 'sr3', 'sr4', 'sr5']

/* ---------- Daily staff work ---------- */
/* Tax held back from a supplier: 3% above the limit, 30% without a tax number (Proclamation 1395/2025). An accountant must confirm it before real use. */
export const withheld = (kind: string, net: number, tin: boolean) => ((kind === 'goods' && net > 20_000) || (kind === 'service' && net >= 10_000) ? Math.round(net * (tin ? 0.03 : 0.3)) : 0)
export const toPay = (p: { net: number; vat: number; wht: number }) => p.net + p.vat - p.wht
export const PAPER_ACC = ['5200', '5210', '5220', '5230', '1500', '5100']
export const SLIP_ACC = ['5210', '5200', '5220'], SLIP_MAX = 3000
export const NOTES = [200, 100, 50, 10, 5, 1]
export const TEAMS = ['Concrete team', 'Block team', 'Pipe team', 'General help']
export const wage = (rate: number, m?: { d: number; ot: number }) => (m ? Math.round(rate * m.d + rate / 8 * 1.5 * m.ot) : 0)
export const CHECK_FROM = 28, CHECK_LATE = 42 // days: members are checked again every four to six weeks
export const lastCheck = (s: State, member: string) => s.checkups.filter(c => c.member === member).sort((a, b) => b.at - a.at)[0]
export const USE: Record<string, Record<string, number>> = { 'Relaxing massage': { oil: 40, towel: 2 }, 'Deep tissue massage': { oil: 50, towel: 2 }, 'Hot stone massage': { oil: 45, towel: 3 }, 'Moroccan bath': { soap: 60, glove: 1, towel: 2 }, 'Hammam with scrub': { soap: 50, scrub: 80, glove: 1, towel: 3 } }
/* The central finance officer, or the accountant of that one company. */
export const keepsBooks = (who: RoleId, div: string) => who === 'finance' || who === 'acct_' + div || who === 'fin_' + div

export const REQ_NAME: Record<ReqType, string> = {
  site_material: 'Site materials', purchase_order: 'Import order', payment_cert: 'Contractor payment', variation: 'Change of work',
  sale_discount: 'Sale discount', stock_adjust: 'Stock correction', unit_price: 'Apartment price', unit_contract: 'Apartment contract', unit_refund: 'Refund to a home buyer', gym_refund: 'Member refund', payroll: 'Monthly payroll', journal: 'Journal entry', asset_out: 'Equipment leaves',
}

/* Sample limits in birr. The client sets the real ones. Each step is added when the amount is above its floor. */
export const LIMITS: Record<ReqType, { role: RoleId; kind: Step['kind']; over: number }[]> = {
  site_material: [{ role: 'pm', kind: 'check', over: 0 }, { role: 'md_construction', kind: 'approve', over: 250_000 }, { role: 'ceo', kind: 'sign', over: 1_500_000 }],
  purchase_order: [{ role: 'fin_trading', kind: 'check', over: 0 }, { role: 'md_trading', kind: 'approve', over: 0 }, { role: 'cfo', kind: 'approve', over: 2_000_000 }, { role: 'ceo', kind: 'sign', over: 10_000_000 }],
  payment_cert: [{ role: 'pm', kind: 'check', over: 0 }, { role: 'fin_construction', kind: 'check', over: 0 }, { role: 'md_construction', kind: 'approve', over: 0 }, { role: 'cfo', kind: 'approve', over: 1_000_000 }, { role: 'ceo', kind: 'sign', over: 5_000_000 }],
  variation: [{ role: 'md_construction', kind: 'approve', over: 0 }, { role: 'cfo', kind: 'approve', over: 500_000 }, { role: 'ceo', kind: 'sign', over: 2_000_000 }],
  sale_discount: [{ role: 'showroom', kind: 'check', over: 0 }, { role: 'md_trading', kind: 'approve', over: 0 }, { role: 'cfo', kind: 'approve', over: 500_000 }],
  stock_adjust: [{ role: 'md_trading', kind: 'approve', over: 0 }, { role: 'cfo', kind: 'approve', over: 300_000 }],
  unit_price: [{ role: 'md_construction', kind: 'approve', over: 0 }, { role: 'cfo', kind: 'approve', over: 300_000 }],
  unit_contract: [{ role: 'fin_construction', kind: 'check', over: 0 }, { role: 'md_construction', kind: 'approve', over: 0 }],
  unit_refund: [{ role: 'fin_construction', kind: 'check', over: 0 }, { role: 'md_construction', kind: 'approve', over: 0 }, { role: 'cfo', kind: 'approve', over: 500_000 }, { role: 'ceo', kind: 'sign', over: 5_000_000 }],
  payroll: [{ role: 'finance', kind: 'check', over: 0 }, { role: 'cfo', kind: 'approve', over: 0 }, { role: 'ceo', kind: 'sign', over: 1_500_000 }],
  journal: [{ role: 'cfo', kind: 'approve', over: 0 }, { role: 'ceo', kind: 'sign', over: 5_000_000 }],
  gym_refund: [{ role: 'sup_fitness', kind: 'check', over: 0 }, { role: 'md_fitness', kind: 'approve', over: 0 }, { role: 'cfo', kind: 'approve', over: 50_000 }],
  asset_out: [{ role: 'md_trading', kind: 'approve', over: 0 }, { role: 'cfo', kind: 'approve', over: 300_000 }],
}

/* The person who raises a request never appears in its own route. */
/* The head stands for the head of the company that asks. */
export const limitsOf = (type: ReqType, d: string) => (type === 'asset_out' ? LIMITS[type].map(l => (l.role === 'md_trading' ? { ...l, role: HEAD[d] || l.role } : l)) : LIMITS[type])
export function buildRoute(type: ReqType, amount: number, raiser: RoleId, c: Control = START, disc?: number): Step[] {
  /* A discount climbs the managers until one has a wide enough range. A large amount still needs the people above the limit. */
  const up = disc === undefined ? [] : askWhom(c, raiser, disc), climb = up.map((r, i) => ({ role: r, kind: (i === up.length - 1 ? 'approve' : 'check') as Step['kind'], over: 0 })), rest = limitsOf(type, role(raiser).div).filter(l => !climb.length || (l.over > 0 && !up.includes(l.role)))
  const s = [...climb, ...rest].filter(l => (l.over === 0 || amount > overOf(c, type, l.role, l.over)) && l.role !== raiser).map(l => ({ role: l.role, kind: l.kind, status: 'waiting' as const }))
  return s.length ? s : [{ role: raiser === 'ceo' ? 'cfo' : 'ceo', kind: 'approve', status: 'waiting' }]
}
export const current = (r: Req) => (r.status === 'waiting' ? r.steps.find(s => s.status === 'waiting') : undefined)
export function canDecide(s: State, r: Req, who: RoleId) {
  const c = current(r)
  return !!c && who !== r.by && !r.steps.some(x => x.status === 'done' && x.by === who) && (c.role === who || s.standin[c.role] === who)
}
export const inbox = (s: State, who: RoleId) => s.reqs.filter(r => canDecide(s, r, who))

/* Fingerprint of a request, so a later change to the document can be seen. Not a certified digital signature. */
export const signText = (r: Pick<Req, 'id' | 'type' | 'amount' | 'version' | 'data' | 'lines'>) => JSON.stringify([r.id, r.type, r.amount, r.version, r.data, r.lines])
export function fingerprint(r: Pick<Req, 'id' | 'type' | 'amount' | 'version' | 'data' | 'lines'>) {
  const t = signText(r)
  let a = 0xdeadbeef, b = 0x41c6ce57
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677) }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  const h = ((b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0')).toUpperCase()
  return h.replace(/(.{4})(?=.)/g, '$1 ')
}

/* ---------- Trading ---------- */
export const STAGES = ['Order approved', 'Paid at bank', 'On the sea', 'Djibouti', 'Dry port', 'Customs', 'Released', 'At warehouse', 'In stock']
export const sku = (s: State, id: string) => s.skus.find(x => x.id === id)!
/* A counter sale can hold several items. The money of each line follows its share of the price. */
export const items = (x: Sale): { sku: string; qty: number }[] => x.lines ?? [{ sku: x.sku, qty: x.qty }]
export function saleNets(s: State, x: Sale) { const L = items(x).map(l => ({ ...l, v: l.qty * ((l as { price?: number }).price ?? sku(s, l.sku).price) })), t = L.reduce((a, l) => a + l.v, 0) || 1; return L.map(l => ({ sku: l.sku, qty: l.qty, net: x.net * l.v / t })) }
export const saleText = (s: State, x: Sale) => { const L = items(x); return `${num(L[0].qty)} ${sku(s, L[0].sku).name}${L.length > 1 ? ` and ${L.length - 1} more` : ''}` }
/* Price groups: a registered customer sees the price of the own group. Everybody else pays the list price. */
export const GROUPS = ['Retail', 'Trade', 'Project']
export const priceFor = (s: State, customer: string, id: string) => { const g = s.customers.find(c => c.name === customer)?.group; return Math.round(sku(s, id).price * (1 - (s.control.price[g || 'Retail'] || 0) / 100)) }
export function reserved(s: State, loc: string, id: string) {
  let n = 0
  if (loc === 'wh') for (const m of s.moves) if (m.status === 'approved') for (const l of m.lines) if (l.sku === id) n += l.qty
  if (loc === 'wh') n += forOrders(s, id)
  for (const x of s.sales) if (x.status === 'waiting' && x.loc === loc) for (const l of items(x)) if (l.sku === id) n += l.qty
  return n
}
export const available = (s: State, loc: string, id: string) => Math.max(0, (sku(s, id).stock[loc] || 0) - reserved(s, loc, id))
export const onTheWay = (s: State, id: string) => s.moves.filter(m => m.status === 'dispatched').reduce((n, m) => n + m.lines.filter(l => l.sku === id).reduce((a, l) => a + l.qty, 0), 0)
/* Everything Trading still owns: on the shelves and in our own trucks. */
export const goods = (s: State) => stockValue(s) + s.moves.filter(m => m.status === 'dispatched').reduce((n, m) => n + m.lines.reduce((a, l) => a + l.qty * sku(s, l.sku).cost, 0), 0) + roadGoods(s)
export const stockValue = (s: State, loc?: string) => s.skus.reduce((n, k) => n + k.cost * (loc ? k.stock[loc] || 0 : Object.values(k.stock).reduce((a, b) => a + b, 0)), 0)
/* Price one own company charges the other: cost plus a sample 8%. */
export const siteP = (s: State, id: string) => Math.round(sku(s, id).cost * 1.08)

/* True cost of a shipment. Rates are sample settings; the customs assessment replaces them. */
export function landed(s: State, sh: Shipment) {
  const rows = sh.lines.map(l => { const k = sku(s, l.sku); return { k, l, goods: l.qty * k.usd * sh.rate, vol: l.qty * k.vol } })
  const goods = rows.reduce((a, r) => a + r.goods, 0), vol = rows.reduce((a, r) => a + r.vol, 0)
  const freight = sh.freight * sh.rate, ins = sh.insurance * sh.rate, local = sh.local.reduce((a, c) => a + c[1], 0)
  const out = rows.map(r => {
    const cif = r.goods + freight * (r.vol / vol) + ins * (r.goods / goods)
    const duty = cif * r.k.duty, vat = (cif + duty) * VAT, surtax = (cif + duty + vat) * 0.1, wht = cif * 0.03
    const cost = cif + duty + surtax + local * (r.vol / vol)
    const good = r.l.good ?? r.l.qty
    return { ...r, cif, duty, vat, surtax, wht, cost, unit: good ? cost / good : 0, planned: cost / r.l.qty }
  })
  const sum = (f: (x: typeof out[0]) => number) => out.reduce((a, x) => a + f(x), 0)
  return { rows: out, goods, freight, ins, local, duty: sum(x => x.duty), surtax: sum(x => x.surtax), vat: sum(x => x.vat), wht: sum(x => x.wht), total: sum(x => x.cost) }
}
/* Three kinds of drawer: a showroom keeps today's cash sales, the gym today's cash payments, the site office a fixed sum. */
export const TILL: Partial<Record<RoleId, string>> = { cashier: 'sr1', seller: 'sr1', seller2: 'sr2', seller3: 'sr3', seller4: 'sr4', seller5: 'sr5', cashier_construction: 'office', cashier_fitness: 'gym' }
export const TILLS: Record<string, { name: string; div: Div }> = { ...Object.fromEntries(SHOWROOMS.map(l => [l, { name: LOCS[l], div: 'trading' as Div }])), office: { name: 'Site office', div: 'construction' }, gym: { name: 'No.1 Fitness', div: 'fitness' } }
export const FLOAT = 40_000
export const slipsToday = (s: State, loc: string) => s.slips.filter(x => x.loc === loc && dayKey(x.at) === s.day).reduce((a, x) => a + x.amount, 0)
const taken = (s: State, loc: string) => loc === 'office' ? s.float + slipsToday(s, loc) : loc === 'gym' ? s.money.filter(m => m.div === 'fitness' && m.cash && m.dir === 'in' && dayKey(m.at) === s.day).reduce((a, m) => a + m.amount, 0) : s.sales.filter(x => x.loc === loc && x.method === 'Cash' && x.status === 'done' && dayKey(x.at) === s.day).reduce((a, x) => a + x.total, 0)
export const expectedCash = (s: State, loc: string) => taken(s, loc) - s.slips.filter(x => x.loc === loc && dayKey(x.at) === s.day).reduce((a, x) => a + x.amount, 0)
export const closedToday = (s: State, loc: string) => s.closes.find(c => c.loc === loc && c.day === s.day)

/* ---------- Construction ---------- */
export const budget = (b: Boq) => b.qty * b.rate + b.variation
export const earned = (b: Boq) => budget(b) * b.done / 100
export function forecast(b: Boq) {
  /* Material delivered but not built in yet belongs to the remaining work, so it is not counted as overspending. */
  const used = b.actual - b.onsite, f = b.done >= 10 && earned(b) > 0 ? used / earned(b) : 1
  return Math.max(b.actual + b.committed, used + (budget(b) - earned(b)) * f)
}
/* Money still free on a budget line, after what is spent, promised and already asked for. */
export const boqLeft = (s: State, b: Boq) => budget(b) - b.actual - b.committed - s.reqs.filter(q => q.type === 'site_material' && (q.status === 'waiting' || q.status === 'returned') && q.data.boq === b.code).reduce((a, q) => a + q.amount, 0)
export const boqState = (b: Boq) => { const r = forecast(b) / budget(b); return r > 1.05 ? 'over' : r > 1.02 ? 'watch' : 'ok' }
export function project(s: State) {
  const t = (f: (b: Boq) => number) => s.boq.reduce((a, b) => a + f(b), 0)
  const bac = t(budget), ev = t(earned), ac = t(b => b.actual), com = t(b => b.committed), eac = t(forecast)
  return { bac, ev, ac, com, eac, progress: ev / bac, variance: bac - eac }
}
export const RETENTION = 0.05, ADVANCE = 0.2
/* What a contractor really receives: the measured work less what stays with us, the advance and the tax held back. */
export const certPay = (gross: number) => { const held = Math.round(gross * RETENTION), advance = Math.round(gross * ADVANCE), tax = withheld('service', gross, true); return { gross, held, advance, tax, net: gross - held - advance - tax } }
export const certNet = (gross: number) => certPay(gross).net
export const certLines = (gross: number): [string, string][] => { const p = certPay(gross); return [['Work measured', birr(gross)], ['Held back until defects are fixed, 5%', birr(-p.held)], ['Advance recovered, 20%', birr(-p.advance)], ['Tax held back, 3%', birr(-p.tax)], ['To pay the contractor', birr(p.net)]] }
/* The money that really leaves for a request, when it is not the same as the amount asked. */
export function payable(r: Req) {
  if (r.type !== 'payment_cert') return null
  const p = certPay(r.amount); return { net: p.net, from: 'Work measured', gross: p.gross, less: [['Held back until defects are fixed, 5%', p.held], ['Advance recovered, 20%', p.advance], ['Tax held back, 3%', p.tax]] as [string, number][] }
}

/* ---------- Apartments ---------- */
export const STAGE_PLAN: { name: string; pct: number; floor?: number }[] = [
  { name: 'Reservation', pct: 5 }, { name: 'Contract signed', pct: 25 }, { name: 'Structure reaches floor 15', pct: 15, floor: 15 },
  { name: 'Structure complete, floor 27', pct: 15, floor: 27 }, { name: 'Walls and first pipes complete', pct: 15 }, { name: 'Finishing complete', pct: 15 }, { name: 'Handover', pct: 10 },
]
export const netPrice = (u: Unit) => Math.round(u.price * (1 - u.disc / 100))
export function schedule(s: State, u: Unit) {
  let left = u.pays.reduce((a, p) => a + p.amount, 0)
  return STAGE_PLAN.map((st, i) => {
    const amount = Math.round(netPrice(u) * st.pct / 100)
    const due = i === 0 ? u.status !== 'available' : u.status === 'contracted' && (i === 1 || (!!st.floor && s.structureFloor >= st.floor))
    const paid = Math.min(left, amount); left -= paid
    return { ...st, amount, due, paid, open: due ? amount - paid : 0 }
  })
}
export const unitPaid = (u: Unit) => u.pays.reduce((a, p) => a + p.amount, 0)
export const unitOverdue = (s: State, u: Unit) => (u.status === 'contracted' ? schedule(s, u).reduce((a, x) => a + x.open, 0) : 0)
export const PAY_METHODS = ['Bank transfer', 'Bank payment order (CPO)', 'Telebirr']

/* ---------- Fitness ---------- */
export const PLANS: Record<string, { days: number; price: number }> = {
  'Monthly': { days: 30, price: 4500 }, 'Quarterly': { days: 90, price: 12000 }, 'Half year': { days: 182, price: 22500 },
  'Annual': { days: 365, price: 40000 }, 'Couple annual': { days: 365, price: 72000 }, 'Teen monthly': { days: 30, price: 7000 }, 'Taekwondo monthly': { days: 30, price: 4000 },
}
export type MState = 'active' | 'expiring' | 'expired' | 'frozen'
export const mState = (s: State, m: Member): MState => m.frozen ? 'frozen' : m.end < s.now ? 'expired' : m.end - s.now < 7 * DAY ? 'expiring' : 'active'
export const deferred = (s: State) => s.members.reduce((a, m) => a + (m.end > s.now ? m.paid / (1 + VAT) * Math.min(1, (m.end - s.now) / (m.span || PLANS[m.plan].days * DAY)) : 0), 0) // before VAT
export function renewal(s: State) {
  const due = s.members.filter(m => { const e = m.prevEnd && m.prevEnd > s.now - 30 * DAY ? m.prevEnd : m.end; return e > s.now - 30 * DAY && e <= s.now })
  const done = due.filter(m => m.end > s.now)
  return { due: due.length, done: done.length, rate: due.length ? done.length / due.length : 0 }
}
export const SERVICES: Record<string, { mins: number; price: number; rooms: string[]; staff: string[] }> = {
  'Relaxing massage': { mins: 60, price: 2800, rooms: ['Massage room 1', 'Massage room 2'], staff: ['Senait', 'Yordanos', 'Kalkidan'] },
  'Deep tissue massage': { mins: 60, price: 3200, rooms: ['Massage room 1', 'Massage room 2'], staff: ['Yordanos', 'Kalkidan'] },
  'Hot stone massage': { mins: 75, price: 3900, rooms: ['Massage room 1', 'Massage room 2'], staff: ['Senait'] },
  'Moroccan bath': { mins: 60, price: 2500, rooms: ['Hammam 1', 'Hammam 2'], staff: ['Rediet', 'Eden'] },
  'Hammam with scrub': { mins: 90, price: 3600, rooms: ['Hammam 1', 'Hammam 2'], staff: ['Rediet', 'Eden'] },
}
export const GAP = 15 * 60e3
export const spanOf = (service: string) => SERVICES[service].mins * 60e3 + GAP
export function clash(s: State, b: { service: string; therapist: string; room: string; start: number }) {
  const end = b.start + spanOf(b.service)
  for (const x of s.bookings) {
    if (x.status === 'noshow' || x.start >= end || x.start + spanOf(x.service) <= b.start) continue
    if (x.therapist === b.therapist) return `${b.therapist} is busy with ${x.client} until ${hm(x.start + spanOf(x.service))}, cleaning included.`
    if (x.room === b.room) return `${b.room} is taken until ${hm(x.start + spanOf(x.service))}, cleaning included.`
  }
  return ''
}

/* ---------- Group ---------- */
export const monthMoney = (s: State, d: Div, dir: 'in' | 'out' = 'in') => { const m = s.day.slice(0, 7); return s.money.filter(x => x.div === d && x.dir === dir && !x.own && dayKey(x.at).slice(0, 7) === m).reduce((a, x) => a + x.amount, 0) }
export const cashOf = (s: State, d: Div) => s.cash[d] + s.money.filter(x => x.div === d && x.ref !== 'opening').reduce((a, x) => a + (x.dir === 'in' ? x.amount : -x.amount), 0)
export const series = (s: State, d: Div) => [...s.history[d], monthMoney(s, d)]
export const icOpen = (s: State) => s.interco.filter(x => x.sold - x.credit !== x.bought)
export const icBalance = (s: State) => s.interco.reduce((a, x) => a + x.sold - x.credit - x.paid, 0)
export const tradeOverdue = (s: State) => s.customers.filter(c => c.late > 0).reduce((a, c) => a + c.balance, 0)
export const buyerOverdue = (s: State) => s.units.reduce((a, u) => a + unitOverdue(s, u), 0)

export interface Alert { div: Div; level: 'bad' | 'warn'; text: string; to: string }
export function alerts(s: State): Alert[] {
  const a: Alert[] = []
  for (const b of s.boq) if (boqState(b) === 'over') a.push({ div: 'construction', level: 'bad', text: `${b.name} is heading ${br(forecast(b) - budget(b))} over budget`, to: '/project' })
  const late = s.units.filter(u => unitOverdue(s, u) > 0)
  if (late.length) a.push({ div: 'construction', level: 'bad', text: `${late.length} apartment buyers are late, ${br(buyerOverdue(s))} in total`, to: '/units' })
  for (const c of s.cheques) if (c.status === 'bounced') a.push({ div: 'trading', level: 'bad', text: `Cheque from ${c.customer} bounced, ${br(c.amount)}`, to: '/sales' })
  for (const h of s.ships) if (h.stage < 7 && h.eta < s.now) a.push({ div: 'trading', level: 'warn', text: `Shipment ${h.id} is ${Math.max(1, Math.floor((s.now - h.eta) / DAY))} days late, now at: ${STAGES[h.stage]}`, to: '/imports' })
  const slow = s.orders.filter(o => o.status === 'open' && dayKey(o.want) < s.day)
  if (slow.length) a.push({ div: 'trading', level: 'warn', text: `${slow.length} customer ${slow.length === 1 ? 'order is' : 'orders are'} late, ${br(slow.reduce((n, o) => n + o.total, 0))} in total`, to: '/orders' })
  const low = s.skus.filter(k => available(s, 'wh', k.id) < k.min)
  if (low.length) a.push({ div: 'trading', level: 'warn', text: `${low.length} ${low.length === 1 ? 'item is' : 'items are'} below the safe level in the warehouse`, to: '/stock' })
  for (const x of icOpen(s)) a.push({ div: 'trading', level: 'warn', text: `Trading and Construction disagree by ${br(x.sold - x.credit - x.bought)} on ${x.move}`, to: '/finance' })
  for (const c of s.closes) if (c.counted !== c.expected) a.push({ div: TILLS[c.loc].div, level: 'warn', text: `${TILLS[c.loc].name} cash was ${br(Math.abs(c.counted - c.expected))} ${c.counted < c.expected ? 'short' : 'over'} on ${c.day === s.day ? 'today' : 'the last close'}`, to: TILLS[c.loc].div === 'trading' ? '/sales' : '/head' })
  const ex = s.members.filter(m => mState(s, m) === 'expiring').length
  if (ex) a.push({ div: 'fitness', level: 'warn', text: `${ex} memberships end within 7 days`, to: '/members' })
  return a.sort((x, y) => (x.level === y.level ? 0 : x.level === 'bad' ? -1 : 1))
}

/* What one person should do now, most urgent first. Everything is read from the records. */
export interface Todo { id: string; text: string; note: string; to: string; act: string; late?: boolean }
export function todos(s: State, who: RoleId): Todo[] {
  const o: Todo[] = [], add = (id: string, text: string, note: string, to: string, act: string, late = false) => o.push({ id, text, note, to, act, late }), names = (l: { sku: string; qty: number }[]) => l.map(x => `${num(x.qty)} ${sku(s, x.sku).name}`).join('; ')
  for (const r of inbox(s, who)) add(r.id, r.title, payable(r) ? `To pay after deductions: ${birr(payable(r)!.net)}` : `${REQ_NAME[r.type]}, ${birr(r.amount)}`, `/approvals?id=${encodeURIComponent(r.id)}`, 'Decide')
  for (const r of s.reqs) if (r.by === who && r.status === 'returned') add(r.id, r.title, 'Sent back to you with a note', `/approvals?id=${encodeURIComponent(r.id)}`, 'Correct it', true)
  for (const t of s.tasks) {
    if (t.to === who && (t.status === 'sent' || t.status === 'accepted')) add(t.id, t.title, `${t.due < s.now ? 'Was due' : 'Due'} ${date(t.due)}`, '/tasks', t.status === 'sent' ? 'Accept' : 'Report', t.due < s.now)
    if (t.from === who && t.status === 'done') add(t.id, t.title, 'Reported done, please check', '/tasks', 'Check')
  }
  if (who === 'store') {
    for (const h of s.ships) if (h.stage === 7) add(h.id, `Count shipment ${h.id}`, `${h.from}, ${h.lines.length} items at the door`, `/imports?id=${encodeURIComponent(h.id)}`, 'Count')
    for (const m of s.moves) if (m.status === 'approved') add(m.id, `Send ${m.id} to ${m.to === 'site' ? 'the site' : LOCS[m.to]}`, names(m.lines), '/stock?tab=moves', 'Send')
  }
  /* Trading: each order stands on one desk at a time */
  for (const q of s.quotes) {
    if (q.status === 'boss' && q.ask === who) add(q.id, `Discount for ${q.customer}`, `${q.disc}% on ${birr(q.total)}`, `/orders?id=${encodeURIComponent(q.id)}`, 'Decide')
    if (who === q.by && q.status === 'sent') add(q.id, `Ask ${q.customer} for the answer`, q.until < s.now ? 'The proforma has ended' : `The proforma ends on ${date(q.until)}`, `/orders?id=${encodeURIComponent(q.id)}`, 'Open', q.until < s.now)
  }
  for (const x of s.orders) if (DESK[stage(s, x)] === who) { const g = stage(s, x), late = x.want < s.now - DAY / 2; add(x.id, `${{ money: 'Look for the money of', pick: 'Pick the goods for', load: 'Load the goods for', road: 'Bring the signed slip from', done: '', stopped: '' }[g]} ${x.customer}`, `${x.id}, wanted on ${date(x.want)}`, `/orders?id=${encodeURIComponent(x.id)}`, { money: 'Open', pick: 'Pick', load: 'Load', road: 'Record', done: '', stopped: '' }[g], late) }
  if (who === 'store') for (const c of s.counts) if (c.status === 'asked') add(c.id, `Count ${c.rows.length} ${c.rows.length === 1 ? 'item' : 'items'} on the shelf`, 'Asked by the Inventory Controller', '/inventory?tab=counts', 'Count')
  if (who === 'stock') {
    for (const c of s.counts) if (c.status === 'counted') { const n = c.rows.filter(r => r.sys !== r.got).length; add(c.id, `Close count ${c.id}`, n ? `${n} ${n === 1 ? 'item is' : 'items are'} different` : 'Everything agrees', '/inventory?tab=counts', 'Open') }
    const f = figures(s), d = f.filter(x => x.due).length, o = f.filter(x => x.order && !s.tasks.some(t => t.status !== 'closed' && t.from === 'stock' && t.title === `Order ${x.k.name}`)).length, l = s.lots.filter(x => x.qty && !x.shade).length
    if (o) add('order', `${o} ${o === 1 ? 'item needs' : 'items need'} a new order`, 'Free and coming stock will not last', '/inventory?tab=order', 'Open'); if (d) add('due', `${d} ${d === 1 ? 'item is' : 'items are'} due for a count`, 'Important items every 30 days', '/inventory?tab=counts', 'Ask'); if (l) add('lot', `Write the colour mark of ${l} ${l === 1 ? 'lot' : 'lots'}`, 'It is printed on the box', '/inventory?tab=lots', 'Write')
  }
  if (who === 'importer') for (const h of s.ships) if (h.stage < 7 && h.eta < s.now && !h.ask) add(h.id, `Shipment ${h.id} is late`, `Now at: ${STAGES[h.stage]}`, `/imports?id=${encodeURIComponent(h.id)}`, 'Open', true)
  if (base(who) === 'seller') {
    for (const m of s.moves) if (m.status === 'dispatched' && m.to === locOf(who)) add(m.id, `Confirm delivery ${m.id}`, names(m.lines), '/stock?tab=moves', 'Confirm')
    if (new Date(s.now).getHours() >= 17 && !s.closes.some(c => c.loc === locOf(who) && c.day === s.day)) add('close', 'Close the cash for today', 'Count the drawer', '/sales?tab=closing', 'Open')
  }
  if (who === 'pm') { const n = s.reports.filter(r => r.status === 'submitted').length; if (n) add('rep', `Verify ${n} daily ${n === 1 ? 'report' : 'reports'}`, 'Progress counts after you check it', '/project?tab=reports', 'Verify') }
  if (who === 'engineer') {
    for (const m of s.moves) if (m.status === 'dispatched' && m.to === 'site') add(m.id, `Confirm delivery ${m.id}`, names(m.lines), '/site', 'Confirm')
    if (!s.reports.some(r => dayKey(r.at) === s.day)) add('day', 'Send the daily report', 'Nothing sent today yet', '/site?do=report', 'Write')
  }
  if (who === 'agent') for (const x of s.receipts) if (x.status === 'no' && s.now - x.at < 7 * DAY && !s.receipts.some(y => y.unit === x.unit && y.at > x.at)) add(x.id, `Payment for home ${x.unit} was not found`, x.why || '', '/units?id=' + x.unit, 'Open', true)
  if (who === 'md_trading') { const n = s.skus.filter(k => !k.price).length; if (n) add('price', `Set the price of ${n} new ${n === 1 ? 'item' : 'items'}`, 'They cannot be sold before', '/trading?tab=prices', 'Set') }
  if (who === 'agent') { const l = s.units.filter(u => unitOverdue(s, u) > 0).length; if (l) add('late', `Call ${l} late ${l === 1 ? 'buyer' : 'buyers'}`, `${br(buyerOverdue(s))} in total`, '/units?f=late', 'Show', true) }
  const d = role(who).div as Div
  for (const p of s.papers) if (okNext(p) === who) add(p.id, `${p.party}, ${p.what}`, `A bill of ${birr(toPay(p))} needs your yes`, `/trail?id=${encodeURIComponent(p.id)}`, 'Decide')
  for (const b of s.buys) if (b.status === 'boss' && HEAD[b.div] === who) add(b.id, `Buy ${b.what}`, `${birr(b.quotes[b.pick!].price)}, above the limit of the finance head`, `/trail?id=${encodeURIComponent(b.id)}`, 'Decide')
  if (who === FIN[d]) {
    const c = s.drops.filter(x => x.status === 'sent' && TILLS[x.loc].div === d); if (c.length) add('drops', `Confirm ${c.length} bank ${c.length === 1 ? 'slip' : 'slips'}`, `${birr(c.reduce((a, x) => a + x.amount, 0))} taken to the bank`, '/fin', 'Confirm')
    const b = s.papers.filter(x => mayPay(x) && x.div === d); if (b.length) add('bills', `Pay ${b.length} checked ${b.length === 1 ? 'bill' : 'bills'}`, `${birr(b.reduce((a, x) => a + toPay(x), 0))} in total`, '/desk?tab=bills', 'Pay')
    const f = s.feed.filter(x => x.status === 'open' && x.div === d).length; if (f) add('bank', `Match ${f} bank ${f === 1 ? 'line' : 'lines'}`, 'No record fits yet', '/bank', 'Match')
    const df = s.closes.filter(x => x.counted !== x.expected && !x.seen && TILLS[x.loc].div === d).length, q = s.buys.filter(x => x.status === 'quoted' && x.div === d).length; if (df) add('diff', `Settle ${df} cash ${df === 1 ? 'difference' : 'differences'}`, 'The drawer did not agree', '/fin', 'Settle', true)
    if (q) add('buys', `Choose the supplier for ${q} ${q === 1 ? 'purchase' : 'purchases'}`, 'Three offers each', '/fin?tab=buys', 'Decide')
    if (d === 'construction') { const w = s.receipts.filter(x => x.status === 'sent'); if (w.length) add('homes', `Look for ${w.length} buyer ${w.length === 1 ? 'payment' : 'payments'}`, `${birr(w.reduce((a, x) => a + x.amount, 0))} written down by the agent`, '/fin?tab=homes', 'Look') }
    if (d === 'trading') { for (const h of s.ships) if (h.ask) add('ship' + h.id, `Pay for shipment ${h.id}`, h.stage ? 'Customs and local costs' : 'Supplier, freight and insurance', '/fin?tab=ships', 'Open'); const b = s.orders.filter(x => x.back && !x.back.paid), g = s.backs.filter(x => x.status === 'in'); if (b.length) add('refund', `Pay back ${b.length} stopped ${b.length === 1 ? 'order' : 'orders'}`, birr(b.reduce((a, x) => a + x.back!.amount, 0)), '/fin?tab=back', 'Open', true); if (g.length) add('credit', `Credit ${g.length} ${g.length === 1 ? 'return' : 'returns'}`, 'The keeper accepted the goods', '/fin?tab=back', 'Open') }
    if (d === 'construction') { const k = s.certs.filter(x => x.status === 'approved').length; if (s.float < FLOAT / 2) add('float', 'Fill the office cash again', `${birr(s.float)} left`, '/fin', 'Fill'); if (k) add('cert', `Pay ${k} contractor ${k === 1 ? 'certificate' : 'certificates'}`, 'Approved and ready', '/fin?tab=certs', 'Pay') }
    if (d === 'trading') { const k = s.cheques.filter(x => x.status === 'deposited').length; if (k) add('chq', `Ask the bank about ${k} ${k === 1 ? 'cheque' : 'cheques'}`, 'Cleared or bounced', '/sales?tab=cheques', 'Open') }
  }
  if (who === 'acct_' + d) { const n = s.papers.filter(x => x.status === 'entered' && x.div === d).length; if (n) add('papers', `Check ${n} ${n === 1 ? 'paper' : 'papers'}`, 'Typed by the bookkeeper', '/desk', 'Check') }
  if (who === BOOK[d]) { const r = s.papers.filter(x => x.status === 'returned' && x.div === d).length, l = s.slips.filter(x => !x.filed && TILLS[x.loc].div === d).length; if (r) add('back', `Correct ${r} ${r === 1 ? 'paper' : 'papers'}`, 'Sent back by the accountant', '/entry', 'Correct it', true); if (l) add('file', `File ${l} cash ${l === 1 ? 'receipt' : 'receipts'}`, 'From the cashier', '/entry', 'File') }
  if (TILL[who] && base(who) !== 'seller') { const l = TILL[who]!, c = closedToday(s, l); if (who === 'cashier_fitness') { const n = s.bookings.filter(b => b.ready && b.status === 'arrived').length; if (n) add('take', `Take ${n} spa ${n === 1 ? 'payment' : 'payments'}`, 'The treatment is finished', '/till', 'Open') } if (!c && new Date(s.now).getHours() >= 17) add('close', 'Close the cash for today', 'Count the drawer', '/till', 'Open') }
  if (who === 'collector') { const l = s.customers.filter(c => c.late > 0 && !called(s, c.id)).length; if (l) add('call', `Call ${l} late ${l === 1 ? 'customer' : 'customers'}`, `${br(tradeOverdue(s))} in total`, '/collect', 'Call', true) }
  if (who === 'sales_head') { const l = s.units.filter(u => unitOverdue(s, u) > 0 && !called(s, u.id)).length; if (l) add('call', `${l} late ${l === 1 ? 'buyer was' : 'buyers were'} not called this week`, `${br(buyerOverdue(s))} in total`, '/homes', 'Call', true) }
  if (base(who) === 'showroom') { const shut = who !== 'showroom' && closedToday(s, locOf(who)); if (shut && shut.counted > 0 && !s.drops.some(x => x.loc === locOf(who) && dayKey(x.at) === s.day)) add('bank', 'Take the cash to the bank', birr(shut.counted), '/floor', 'Record'); for (const m of s.moves) if (m.status === 'dispatched' && m.to === locOf(who)) add(m.id, `Count delivery ${m.id}`, names(m.lines), '/floor', 'Count'); const l = lowHere(s, locOf(who)).length; if (l) add('low', `${l} ${l === 1 ? 'item is' : 'items are'} low in the showroom`, 'Ask the warehouse', '/floor', 'Ask') }
  if (who === BUYER[d]) { const to = who === 'purchaser' ? '/buy' : '/shift?tab=buys', a = s.buys.filter(x => x.status === 'asked' && x.div === d).length, b = s.buys.filter(x => x.status === 'agreed' && x.div === d).length; if (b) add('buy', `Buy ${b} agreed ${b === 1 ? 'item' : 'items'}`, 'The offer is chosen', to, 'Buy'); if (a) add('offers', `Collect offers for ${a} ${a === 1 ? 'item' : 'items'}`, 'Three offers each', to, 'Open') }
  if (who === 'qs') { const n = s.boq.filter(b => unbilled(s, b) > 100_000).length; if (n) add('meas', `Measure ${n} budget ${n === 1 ? 'line' : 'lines'}`, 'Finished work is not billed yet', '/measure', 'Measure') }
  if (who === 'foreman') { const n = s.plan.filter(p => !p.result).length; if (s.safety.length < SAFETY.length) add('safe', 'Finish the safety check', `${s.safety.length} of ${SAFETY.length} done`, '/crewplan', 'Open'); if (n) add('plan', `Report ${n} ${n === 1 ? 'team' : 'teams'}`, 'At the end of the day', '/crewplan', 'Report') }
  if (who === 'sup_fitness') { const f = s.faults.filter(x => !x.fixed).length, l = s.supplies.filter(x => x.left < x.min && !s.buys.some(b => b.supply === x.id && b.status !== 'bought')).length; if (f) add('fault', `Solve ${f} ${f === 1 ? 'fault' : 'faults'}`, 'Reported by the team', '/shift', 'Open', true); if (l) add('sup', `Order ${l} spa ${l === 1 ? 'product' : 'products'}`, 'Below the safe level', '/shift?tab=buys', 'Open') }
  if (who === 'attendant' && roundDue(s)) add('round', 'The next round is due', 'Every two hours', '/rounds', 'Start')
  if (who === 'finance') {
    for (const x of icOpen(s)) add(x.id, `Two companies disagree on ${x.move}`, `Difference ${birr(x.sold - x.credit - x.bought)}`, '/finance', 'Solve', true)
    const f = s.feed.filter(x => x.status === 'open').length; if (f) add('bank', `Match ${f} bank ${f === 1 ? 'line' : 'lines'}`, 'No record fits yet', '/bank', 'Match')
  }
  const web = waitingWeb(s, who); if (web.length) add('web', `${web.length} ${web.length === 1 ? 'request' : 'requests'} from the website`, `Newest from ${web[0].name}`, LEAD[web[0].kind].to, 'Answer')
  for (const l of s.leaves) if (maySay(s, l, who)) add(l.id, `${person(s, l.who)!.name}, ${kindName(l.kind).toLowerCase()}`, `${l.days} ${l.days === 1 ? 'day' : 'days'} from ${date(dayAt(l.from))}`, '/leave', 'Decide')
  if (who === 'acct_' + d) { const b = unlabelled(s, d).filter(ready).length, w = !ranFor(s, d) && new Date(s.now).getDate() >= 25; if (b) add('gear', `Give a label to ${b} new ${b === 1 ? 'machine' : 'machines'}`, 'The bill is in the books', '/assets?tab=new', 'Open'); if (w) add('wear', 'Write the wear of this month', 'Once a month, before the month closes', '/assets?tab=wear', 'Open') }
  if (pagesOf(s, who).includes('/taxes')) {
    /* One line for each kind of report, also when it is due for several companies. In the last week it stands on top, because the day is set by law. */
    const W = taxWork(s, who), first = W.filter((x, i) => W.findIndex(y => y.kind === x.kind && y.stage === x.stage && y.month === x.month) === i), n = o.length
    for (const x of first) { const all = W.filter(y => y.kind === x.kind && y.stage === x.stage && y.month === x.month); add(`tax ${x.kind} ${x.div} ${x.month}`, `${{ open: 'Prepare', ready: 'Check', agreed: 'Send', sent: '' }[x.stage]}: ${TAX[x.kind].name}`, `${all.length > 1 ? `${all.length} companies` : DIV[x.div].short}, last day ${date(dayAt(x.last))}`, `/taxes?month=${x.month}&open=${x.kind}.${x.div}`, 'Open', x.last < s.day) }
    if (first.some(x => dayAt(x.last) < s.now + 7 * DAY)) o.unshift(...o.splice(n))
  }
  if (who === 'hr' && !s.payruns.some(p => p.month === payMonth(s) && p.status !== 'stopped')) add('pay', 'Prepare the salaries of this month', `${s.staff.length} people`, '/payroll', 'Prepare')
  if (who === 'reception') { const n = s.members.filter(m => mState(s, m) === 'expiring').length; if (n) add('exp', `Call ${n} members whose plan ends soon`, 'Within 7 days', '/members?f=expiring', 'Show') }
  return o
}

/* ---------- Staff of each company ---------- */
export const FIN: Record<string, RoleId> = { trading: 'fin_trading', construction: 'fin_construction', fitness: 'fin_fitness' }
export const BOOK: Record<string, RoleId> = { trading: 'book_trading', construction: 'book_construction', fitness: 'book_fitness' }
export const HEAD: Record<string, RoleId> = { trading: 'md_trading', construction: 'md_construction', fitness: 'md_fitness' }
export const ACCT: Record<string, RoleId> = { trading: 'acct_trading', construction: 'acct_construction', fitness: 'acct_fitness' }
export const BUYER: Record<string, RoleId> = { construction: 'purchaser', fitness: 'sup_fitness' }
/* The rooms of each company. Sign in and the team list of the head use the same order. */
export const DEPTS: Record<Div | 'central', [string, RoleId[]][]> = {
  central: [['Executives', ['ceo', 'cfo', 'coo']], ['Group office', ['finance', 'hr']]],
  trading: [['Management', ['md_trading']], ['Money', ['fin_trading', 'acct_trading', 'book_trading', 'cashier', 'collector']], ['Showrooms', ['showroom', 'seller', 'showroom2', 'seller2', 'showroom3', 'seller3', 'showroom4', 'seller4', 'showroom5', 'seller5']], ['Warehouse and imports', ['stock', 'store', 'dispatch', 'importer']]],
  construction: [['Management', ['md_construction']], ['Money', ['fin_construction', 'acct_construction', 'book_construction', 'cashier_construction']], ['Tower project', ['pm', 'engineer', 'qs', 'foreman']], ['Site supplies and people', ['purchaser', 'site_store', 'timekeeper']], ['Golden Palace homes', ['sales_head', 'agent']]],
  fitness: [['Management', ['md_fitness']], ['Money', ['fin_fitness', 'acct_fitness', 'book_fitness', 'cashier_fitness']], ['Front desk and floor', ['sup_fitness', 'reception', 'attendant']], ['Training and spa', ['trainer', 'therapist', 'bath']]],
}
/* Who leads whom. Shown in the profile. */
export function bossOf(id: RoleId): RoleId | null {
  const d = role(id).div; if (id === 'ceo') return null; if (d === 'central') return id === 'cfo' || id === 'coo' ? 'ceo' : 'cfo'; if (id === HEAD[d]) return 'ceo'
  if (id === 'collector' || id === ACCT[d] || id === BOOK[d] || id === 'cashier' || id.startsWith('cashier_')) return FIN[d]
  if (base(id) === 'seller') return id.replace('seller', 'showroom') as RoleId; if (id === 'store' || id === 'dispatch') return 'stock'; if (id === 'agent') return 'sales_head'; if (['engineer', 'qs', 'foreman', 'purchaser', 'site_store', 'timekeeper'].includes(id)) return 'pm'
  if (['reception', 'attendant', 'trainer', 'therapist', 'bath'].includes(id)) return 'sup_fitness'; return HEAD[d]
}
/* Sample limits: a larger bill also needs the head of the company, a very large one the CFO. */
export const BILL_HEAD = 200_000, BILL_CFO = 2_000_000, BUY_HEAD = 100_000, BUY_MAX = 500_000
export const payRoute = (p: { div: Div; net: number; vat: number; wht: number }): RoleId[] => [...(toPay(p) > BILL_HEAD ? [HEAD[p.div]] : []), ...(toPay(p) > BILL_CFO ? ['cfo' as RoleId] : [])]
export const mayPay = (p: State['papers'][0]) => p.status === 'posted' && payRoute(p).every(r => p.ok?.includes(r))
export const okNext = (p: State['papers'][0]) => (p.status === 'posted' ? payRoute(p).find(r => !p.ok?.includes(r)) : undefined)
export const called = (s: State, key: string) => s.calls.some(c => c.key === key && s.now - c.at < 7 * DAY)
export const lowHere = (s: State, loc = 'sr1') => s.skus.filter(k => available(s, loc, k.id) < shelf(k) && !s.moves.some(m => m.to === loc && m.status !== 'received' && m.lines.some(l => l.sku === k.id)))
export const shelf = (k: { min: number }) => Math.max(2, Math.round(k.min / 8))
/* Finished work that no contractor payment covers yet. */
export const unbilled = (s: State, b: Boq) => Math.max(0, Math.round(earned(b) - b.actual - s.certs.filter(c => c.boq === b.code && c.status !== 'paid').reduce((a, c) => a + c.gross, 0)))
export const SAFETY = ['Everybody wears a helmet and boots', 'Edges and openings are closed', 'Scaffold is checked', 'Crane area is kept free']
export const ROUND_OK = ['Floors are dry and clean', 'Showers and lockers are clean', 'Machines are wiped', 'Towels are filled up']
export const SUPPLIES_PLACE = ['Gym floor', 'Sauna', 'Steam room', 'Changing rooms', 'Studio', 'Reception']
export const SAUNA = [70, 90], STEAM = [40, 48] // sample ranges in °C
export const roundDue = (s: State) => { const h = new Date(s.now).getHours(), l = s.rounds[0]; return h >= 6 && h < 21 && (!l || s.now - l.at > 2 * HOUR) }

/* ---------- Formatting ---------- */
export const p2 = (n: number) => String(n).padStart(2, '0')
export const dayKey = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}` }
export const hm = (t: number) => { const d = new Date(t); return `${p2(d.getHours())}:${p2(d.getMinutes())}` }
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const mon = (i: number) => MON[((i % 12) + 12) % 12]
export const date = (t: number) => { const d = new Date(t); return `${d.getDate()} ${MON[d.getMonth()]}` }
export const num = (n: number) => Math.round(n).toLocaleString('en-US')
export const birr = (n: number) => (n < 0 ? 'minus ' : '') + 'Br ' + num(Math.abs(n))
export const br = (n: number) => { const a = Math.abs(n), s = n < 0 ? 'minus ' : ''; return s + 'Br ' + (a >= 1e9 ? (a / 1e9).toFixed(2) + 'B' : a >= 1e6 ? (a / 1e6).toFixed(a >= 1e8 ? 0 : 1) + 'M' : a >= 1e4 ? Math.round(a / 1e3) + 'K' : num(a)) }
export const pct = (n: number) => Math.round(n * 100) + '%'
