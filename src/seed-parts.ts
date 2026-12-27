import { KINDS, monthOf, monthly } from './assets'
import { count, next, working } from './leave'
import { DAY, dayKey, ROLES } from './rules'
import type { Asset, Div, RoleId, State } from './types'

/* Equipment, days off and factory codes. Names, places, prices and dates are invented. */
export function seedAssets(s: State, t0: number) {
  const L: [Div, string, string, string, string, number, number, number?][] = [ // company, kind, name, place, keeper, months old, cost, seen days ago
    ['trading', 'vehicle', 'Truck 1, 4 tonnes', 'Main warehouse', 'Girma T.', 34, 6_800_000], ['trading', 'vehicle', 'Truck 2, 10 tonnes', 'Main warehouse', 'Kassahun B.', 21, 11_400_000], ['trading', 'vehicle', 'Pickup', 'Main warehouse', 'Dawit M.', 46, 4_300_000], ['trading', 'machine', 'Forklift, 3 tonnes', 'Main warehouse', 'Abebe M.', 27, 3_650_000],
    ['trading', 'machine', 'Pipe cutting machine', 'Main warehouse', 'Abebe M.', 61, 540_000, 214], ['trading', 'fit', 'Shelves and display bathroom', 'Showroom 1', 'Robel A.', 30, 1_450_000], ['trading', 'fit', 'Shelves and display bathroom', 'Showroom 4', 'Dereje A.', 14, 1_280_000], ['trading', 'office', 'Six computers and printers', 'Showrooms', 'Elias T.', 19, 510_000], ['trading', 'office', 'Old cash printer', 'Showroom 1', 'Nardos W.', 60, 24_000],
    ['construction', 'machine', 'Tower crane, 50 m', 'Tower site', 'Samuel W.', 23, 46_000_000], ['construction', 'machine', 'Site lift, two cabins', 'Tower site', 'Samuel W.', 20, 14_500_000], ['construction', 'machine', 'Concrete pump', 'Tower site', 'Tesfaye G.', 29, 12_800_000], ['construction', 'machine', 'Generator, 250 kVA', 'Site yard', 'Tadesse H.', 38, 5_200_000], ['construction', 'machine', 'Steel bending machine', 'Site yard', 'Tesfaye G.', 44, 860_000, 201],
    ['construction', 'vehicle', 'Site pickup', 'Tower site', 'Samuel W.', 31, 4_100_000], ['construction', 'office', 'Survey instrument', 'Site office', 'Yared K.', 16, 740_000],
    ['fitness', 'gym', 'Treadmills, twelve', 'Gym floor', 'Kaleab T.', 17, 9_600_000], ['fitness', 'gym', 'Strength machines, eighteen', 'Gym floor', 'Kaleab T.', 17, 13_400_000], ['fitness', 'gym', 'Sauna and steam room', 'Spa', 'Senait M.', 26, 8_700_000], ['fitness', 'gym', 'Moroccan bath, stone tables', 'Spa', 'Rediet A.', 26, 5_900_000], ['fitness', 'gym', 'Spinning bikes, fifteen', 'Class room', 'Natnael G.', 11, 4_350_000],
    ['fitness', 'fit', 'Reception and changing rooms', 'Ground floor', 'Meron A.', 26, 6_200_000], ['fitness', 'office', 'Entrance gate and computers', 'Reception', 'Meron A.', 9, 920_000],
  ]
  const now = new Date(s.now), month = dayKey(new Date(now.getFullYear(), now.getMonth() - 1, 15).getTime()).slice(0, 7), sum = { trading: 0, construction: 0, fitness: 0 }
  s.assets = L.map(([div, kind, name, place, keeper, old, cost, ago], i) => {
    const bought = new Date(now.getFullYear(), now.getMonth() - old, 5 + i % 20, 10).getTime(), a: Asset = { id: 'FA ' + (101 + i), div, kind, name, place, keeper, bought, cost, life: KINDS[kind][1], worn: 0, status: i === 17 ? 'repair' : 'use', seen: t0 - (ago || 12 + i * 5) * DAY, seenBy: ({ trading: 'acct_trading', construction: 'acct_construction', fitness: 'acct_fitness' } as Record<Div, RoleId>)[div] }
    const m = monthly(a), before = Math.max(0, monthOf(s.now) - monthOf(bought) - 1); a.worn = Math.min(cost, m * before); if (i === 17) a.note = 'One cable is broken, the part is ordered.'
    if (m * (before - 1) < cost && before > 0) sum[div] += Math.min(m, cost - m * (before - 1)); return a
  })
  s.deps = (['trading', 'construction', 'fitness'] as Div[]).map(div => ({ div, month, amount: sum[div], at: new Date(now.getFullYear(), now.getMonth(), 0, 16).getTime(), by: ({ trading: 'acct_trading', construction: 'acct_construction', fitness: 'acct_fitness' } as Record<Div, RoleId>)[div] }))
}
/* The part of the wear that belongs to this year of the books, five months so far. */
export const wearYear = (s: State, d: Div) => s.assets.filter(a => a.div === d).reduce((n, a) => n + Math.min(a.worn, monthly(a) * Math.min(5, Math.max(0, monthOf(s.now) - monthOf(a.bought) - 1))), 0)

const JOB: Partial<Record<RoleId, [string, number]>> = {
  importer: ['Import officer', 0], store: ['Warehouse keeper', 0], stock: ['Inventory controller', 0], dispatch: ['Dispatch officer', 0], cashier: ['Cashier', 0], fin_trading: ['Finance head', 0], acct_trading: ['Accountant', 0], book_trading: ['Bookkeeper', 0], collector: ['Collection officer', 0],
  seller: ['Showroom sales', 0], seller2: ['Showroom sales', 1], seller3: ['Showroom sales', 2], seller4: ['Showroom sales', 3], seller5: ['Showroom sales', 4], showroom: ['Showroom supervisor', 0], showroom2: ['Showroom supervisor', 1], showroom3: ['Showroom supervisor', 2], showroom4: ['Showroom supervisor', 3], showroom5: ['Showroom supervisor', 4],
  pm: ['Project manager', 0], engineer: ['Site engineer', 0], fin_construction: ['Finance head', 0], acct_construction: ['Accountant', 0], book_construction: ['Bookkeeper', 0], cashier_construction: ['Cashier', 0], qs: ['Quantity surveyor', 0], foreman: ['Foreman', 0], purchaser: ['Purchaser', 0], timekeeper: ['Timekeeper', 0], sales_head: ['Sales manager', 0], site_store: ['Site store keeper', 0], agent: ['Sales agent', 0],
  sup_fitness: ['Gym supervisor', 0], fin_fitness: ['Finance head', 0], acct_fitness: ['Accountant', 0], book_fitness: ['Bookkeeper', 0], cashier_fitness: ['Cashier', 0], attendant: ['Attendant', 0], reception: ['Reception', 0], trainer: ['Trainer', 0], therapist: ['Therapist', 0], bath: ['Therapist', 1],
}
/* Everybody who signs in is also a line in the staff list, with the same name. Managers of the group have no pay line here. */
export function seedLeave(s: State, at: number) {
  const back = (y: number, d: number) => { const x = new Date(at); return new Date(x.getFullYear() - y, x.getMonth(), x.getDate() - d, 9).getTime() }
  const link = new Map<string, RoleId>()
  for (const r of ROLES) { const j = JOB[r.id]; if (!j) continue; const e = s.staff.filter(x => x.div === r.div && x.job === j[0])[j[1]]; e.name = r.person; link.set(e.id, r.id) }
  s.staff.find(e => e.job === 'Cleaner')!.name = 'Genet Worku'; s.staff.forEach((e, i) => { e.tin = '0000000' + (101 + i) })
  s.people = [...s.staff.map((e, i) => ({ id: e.id, role: link.get(e.id), name: e.name, job: e.job, div: e.div, from: i % 9 === 8 ? back(0, 150) : back(1 + (i * 5) % 9, 20 + (i * 37) % 300), used: i % 9 === 8 ? 0 : (i * 3) % 11 })),
    ...ROLES.filter(r => !JOB[r.id]).map((r, i) => ({ id: 'P' + (1 + i), role: r.id, name: r.person, job: r.title, div: r.div, from: back(3 + i, 60 + i * 20), used: 2 + i }))]
  const by = (r: RoleId) => s.people.find(p => p.role === r)!, plain = (job: string, n = 0) => s.people.filter(p => p.job === job && !p.role)[n]
  const D = (n: number) => { let d = next(s.day, n); while (!working(d)) d = next(d); return d }, end = (from: string, work: number) => { let d = from; while (count('annual', from, d) < work) d = next(d); return d }
  let n = 60
  const add = (who: State['people'][0], kind: string, from: string, to: string, status: State['leaves'][0]['status'], note: string, asked: number, extra: Partial<State['leaves'][0]> = {}) => s.leaves.unshift({ id: 'LV ' + ++n, who: who.id, kind, from, to, days: count(kind, from, to), note, at: at - asked * DAY, by: who.role || 'hr', status, ...(status === 'yes' || status === 'no' ? { done: at - (asked - 1) * DAY, doneBy: (who.div === 'trading' ? 'md_trading' : who.div === 'construction' ? 'md_construction' : 'md_fitness') as RoleId } : {}), ...extra })
  const guard = plain('Site guard'), loader = plain('Loader'), driver = plain('Driver', 1), clean = plain('Cleaner')
  for (const p of [guard, loader, driver, clean, by('seller'), by('engineer'), by('cashier_fitness'), by('reception'), by('seller3')]) if (at - p.from < 370 * DAY) p.from = back(2, 40)
  add(guard, 'sick', next(s.day, -44), next(s.day, 6), 'yes', 'Operation, the doctor paper is with HR.', 43)
  add(clean, 'maternity', next(s.day, -30), end(next(s.day, -30), 120), 'yes', '', 50)
  const m = s.day.slice(0, 8) + '02', from = working(m) ? m : next(m); add(driver, 'unpaid', from, end(from, 3), 'yes', 'Family matter in Jimma.', 28)
  add(loader, 'annual', next(s.day, -3), end(next(s.day, -3), 6), 'yes', '', 12)
  add(by('seller3'), 'annual', D(2), end(D(2), 4), 'yes', '', 6, { doneBy: 'showroom3' })
  add(by('seller'), 'annual', D(12), end(D(12), 5), 'waiting', 'Christmas with my family in Gondar.', 1)
  add(by('engineer'), 'family', D(5), end(D(5), 3), 'waiting', 'My wedding.', 1); add(by('cashier_fitness'), 'annual', D(9), end(D(9), 3), 'waiting', '', 2)
  add(by('reception'), 'annual', D(4), end(D(4), 2), 'no', '', 5, { doneBy: 'sup_fitness', answer: 'Two people are already away in that week.' })
}
/* Codes of our own range, which starts with 2, so they never look like the code of a real factory. */
export const EAN: Record<string, string> = { PPR25: '2000000000251', UPVC110: '2000000001104', MIX01: '2000000003016', SHW01: '2000000004013', WC01: '2000000005010', BAS01: '2000000006017' }
