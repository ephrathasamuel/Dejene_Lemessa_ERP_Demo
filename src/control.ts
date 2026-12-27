import type { Control, Div, ReqType, RoleId, State } from './types'
import { dayKey, HEAD, LIMITS, monthMoney, role, ROLES } from './rules'

/* What the managers decide themselves: discount ranges, targets, who may open what, and from which amount the next person must agree. */
export const DISC_TOP = 30 // nobody goes above this, sample
export const START: Control = {
  disc: { seller: 5, seller2: 5, seller3: 5, seller4: 5, seller5: 5, showroom: 10, showroom2: 10, showroom3: 10, showroom4: 10, showroom5: 10, md_trading: 25, agent: 1, sales_head: 3, md_construction: 10, ceo: DISC_TOP },
  goals: { trading: 75_000_000, construction: 50_000_000, fitness: 2_800_000, margin: 22, sr1: 150_000, sr2: 150_000, sr3: 150_000, sr4: 150_000, sr5: 150_000, seller: 4, homes: 6, agent: 5, members: 40, desk: 60 },
  add: {}, cut: {}, over: {}, price: { Retail: 0, Trade: 4, Project: 6 },
}
/* Who a discount goes to when it is above the own range. */
export const UP: Partial<Record<RoleId, RoleId>> = { seller: 'showroom', showroom: 'md_trading', seller2: 'showroom2', showroom2: 'md_trading', seller3: 'showroom3', showroom3: 'md_trading', seller4: 'showroom4', showroom4: 'md_trading', seller5: 'showroom5', showroom5: 'md_trading', md_trading: 'ceo', agent: 'sales_head', sales_head: 'md_construction', md_construction: 'ceo' }
export const chain = (who: RoleId): RoleId[] => { const l: RoleId[] = []; for (let x = UP[who]; x; x = UP[x]) l.push(x); return l }
export const may = (c: Control, who: RoleId) => c.disc[who] ?? 0
/* Everybody who must agree: each manager on the way up, until one whose own range is wide enough. */
export function askWhom(c: Control, by: RoleId, disc: number): RoleId[] { if (disc <= may(c, by)) return []; const l = chain(by), i = l.findIndex(x => may(c, x) >= disc); return i < 0 ? l : l.slice(0, i + 1) }
export const below = (who: RoleId) => (Object.keys(UP) as RoleId[]).filter(x => chain(x).includes(who))

/* ---------- Targets ---------- */
export interface Goal { key: string; name: string; by: RoleId; unit: 'birr' | '%' | ''; max: number; per: string; now?: (s: State) => number; div: Div }
const today = (s: State, t: number) => dayKey(t) === s.day, month = (s: State, t: number) => dayKey(t).slice(0, 7) === s.day.slice(0, 7)
const shop = (loc: string, n: number): Goal => ({ key: loc, name: `Showroom ${n}, sales`, by: 'md_trading', unit: 'birr', max: 50_000_000, per: 'a day', div: 'trading', now: s => s.sales.filter(x => x.loc === loc && x.status === 'done' && today(s, x.at)).reduce((a, x) => a + x.total, 0) })
export const GOALS: Goal[] = [
  { key: 'trading', name: 'Trading, money received', by: 'ceo', unit: 'birr', max: 1e10, per: 'a month', div: 'trading', now: s => monthMoney(s, 'trading') },
  { key: 'construction', name: 'Construction, money received', by: 'ceo', unit: 'birr', max: 1e10, per: 'a month', div: 'construction', now: s => monthMoney(s, 'construction') },
  { key: 'fitness', name: 'Fitness, money received', by: 'ceo', unit: 'birr', max: 1e10, per: 'a month', div: 'fitness', now: s => monthMoney(s, 'fitness') },
  { key: 'margin', name: 'Margin of each product', by: 'md_trading', unit: '%', max: 80, per: 'of the price', div: 'trading' },
  shop('sr1', 1), shop('sr2', 2), shop('sr3', 3), shop('sr4', 4), shop('sr5', 5),
  { key: 'seller', name: 'All showrooms, new proformas', by: 'md_trading', unit: '', max: 200, per: 'a day', div: 'trading', now: s => s.quotes.filter(q => q.by.startsWith('seller') && today(s, q.at)).length },
  { key: 'homes', name: 'Homes reserved', by: 'md_construction', unit: '', max: 200, per: 'a month', div: 'construction', now: s => s.units.filter(u => u.pays[0] && month(s, u.pays[0].at)).length },
  { key: 'agent', name: 'Sales Agent, calls to buyers', by: 'sales_head', unit: '', max: 200, per: 'a day', div: 'construction', now: s => s.calls.filter(c => c.by === 'agent' && today(s, c.at)).length },
  { key: 'members', name: 'New members', by: 'md_fitness', unit: '', max: 5000, per: 'a month', div: 'fitness', now: s => s.members.filter(m => month(s, m.start)).length },
  { key: 'desk', name: 'Members checked in', by: 'sup_fitness', unit: '', max: 5000, per: 'a day', div: 'fitness', now: s => s.checkins.filter(c => c.ok && today(s, c.at)).length },
]
export const goalOf = (s: State, key: string) => s.control.goals[key]
/* The manager named on the target, or the head of that company, or the chief executive. */
export const setsGoal = (who: RoleId, g: Goal) => who === g.by || who === 'ceo' || (who === HEAD[g.div] && g.by !== 'ceo')

/* ---------- Who may open what ---------- */
const shared: Record<Div, string[]> = { trading: ['/trading', '/orders', '/dispatch', '/inventory', '/stock', '/imports', '/sales'], construction: ['/project', '/site', '/units', '/sitestore', '/attendance'], fitness: ['/members', '/spa'] }
export const PAGE_NAME: Record<string, string> = { '/trading': 'Trading today', '/orders': 'Orders', '/taxes': 'Tax reports', '/history': 'History', '/dispatch': 'Warehouse gate', '/inventory': 'Inventory', '/stock': 'Stock', '/imports': 'Imports', '/sales': 'Sales and cash', '/project': 'Project cost', '/site': 'Site', '/units': 'Apartments', '/sitestore': 'Site store', '/attendance': 'Attendance', '/members': 'Members', '/spa': 'Spa and classes', '/accounts': 'Accounts', '/invoices': 'Invoices', '/bank': 'Bank', '/trail': 'Paper trail', '/finance': 'Group finance', '/payroll': 'Payroll', '/audit': 'Activity record', '/assets': 'Equipment' }
/* Pages of the own company only. Salaries, group money and the activity record stay with central management. */
export const offer = (id: RoleId): string[] => { const d = role(id).div; return d === 'central' ? [...shared.trading, ...shared.construction.slice(0, 3), ...shared.fitness, '/finance', '/accounts', '/payroll', '/invoices', '/bank', '/taxes', '/trail', '/audit', '/assets'] : [...shared[d], '/accounts', '/invoices', '/bank', '/taxes', '/trail', '/assets'] }
export const pagesOf = (s: Pick<State, 'control'>, id: RoleId) => { const r = role(id), cut = s.control.cut[id] || []; return [...r.pages, ...(s.control.add[id] || []).filter(p => !r.pages.includes(p))].filter(p => !cut.includes(p)) }
export const fixedPage = (id: RoleId, p: string) => role(id).home === p
export const setsAccess = (who: RoleId, id: RoleId) => who !== id && id !== 'ceo' && (who === 'ceo' || (role(id).div !== 'central' && who === HEAD[role(id).div as Div]))
export const staffOf = (who: RoleId) => ROLES.filter(r => setsAccess(who, r.id))
/* The work behind each page. When a page is taken away, its work is refused as well, also on the server. */
const DOOR: [string[], string][] = [
  [['/orders'], 'quoteNew quoteLost quoteAgain orderNew orderPaid orderStop custNew'], [['/dispatch', '/orders'], 'pick tripSend tripDone backIn'], [['/inventory'], 'countAsk countDo countOk lotSet reorder skuNew'], [['/imports'], 'shipDoc shipMove shipCount poNew'],
  [['/stock', '/inventory', '/floor'], 'moveNew adjust'], [['/sales'], 'saleNew cheque'], [['/invoices'], 'lineSet invSend saleBack'], [['/bank'], 'bankFee bankUnit bankSeen'], [['/site'], 'siteAsk report'], [['/units', '/homes'], 'hold release unitPay unitBack contract'],
  [['/sitestore'], 'siteOut siteCount'], [['/attendance'], 'mark crewAdd'], [['/members'], 'checkin renew join freeze memberBack'], [['/spa', '/shift'], 'book bookMove classJoin'], [['/payroll'], 'staffSet payOut'], [['/taxes'], 'taxReady taxOk taxBack taxSent'], [['/assets'], 'assetNew depRun assetSet assetSeen assetOut'],
]
export function doorShut(s: State, who: RoleId, t: string) { const d = DOOR.find(x => x[1].split(' ').includes(t)); if (!d) return false; const had = d[0].filter(p => role(who).pages.includes(p)), now = pagesOf(s, who); return had.length > 0 && !had.some(p => now.includes(p)) }

/* ---------- From which amount the next person must agree ---------- */
export const overOf = (c: Control, type: ReqType, id: RoleId, over: number) => (over ? c.over[`${type}:${id}`] ?? over : 0)
