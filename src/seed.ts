import { EAN, seedAssets, seedLeave } from './seed-parts'
import { START } from './control'
import { QUOTE_DAYS, sum, TRUCKS } from './flow'
import type { Boq, Booking, Member, Move, Req, ReqType, RoleId, Sku, State, Unit } from './types'
import { opening, post as book, payRow, shipPay, splitVat, testReg } from './books'
import { BOOK, FLOAT, buildRoute, certLines, DAY, dayKey, fingerprint, HOUR, landed, PLANS, SERVICES, STAGE_PLAN, unitOverdue, withheld, birr } from './rules'

/* Every name, amount and quantity here is invented. Unit counts, sizes and price range follow the public listing. */
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const FIRST = ['Abel', 'Almaz', 'Amanuel', 'Aster', 'Bereket', 'Biruk', 'Birtukan', 'Daniel', 'Eden', 'Elias', 'Eyerusalem', 'Fikru', 'Genet', 'Getachew', 'Haben', 'Helen', 'Kaleb', 'Lensa', 'Lidya', 'Mahlet', 'Mekdes', 'Mikias', 'Nahom', 'Natnael', 'Robel', 'Ruth', 'Saba', 'Samrawit', 'Sara', 'Solomon', 'Surafel', 'Tewodros', 'Tsion', 'Wubit', 'Yared', 'Yohannes', 'Zewdu']
const LAST = ['Abebe', 'Alemu', 'Assefa', 'Ayele', 'Bekele', 'Demissie', 'Desta', 'Fikadu', 'Gebre', 'Girma', 'Haile', 'Kebede', 'Lemma', 'Mengistu', 'Mulugeta', 'Negash', 'Regassa', 'Tadesse', 'Tefera', 'Tesfaye', 'Tolossa', 'Worku', 'Yilma', 'Zeleke']

const SKU: [string, string, string, string, number, number, number, number[]][] = [
  // id, name, category, unit, price before VAT, volume m3, safe level, stock [wh, showroom 1 to 5]
  ['PPR20', 'PPR pipe 20 mm PN20, 4 m', 'Pipes', 'bar', 420, 0.0016, 800, [2650, 140, 120, 160, 210, 90]],
  ['PPR25', 'PPR pipe 25 mm PN20, 4 m', 'Pipes', 'bar', 640, 0.0025, 1000, [640, 95, 80, 110, 130, 60]],
  ['PPR32', 'PPR pipe 32 mm PN20, 4 m', 'Pipes', 'bar', 1050, 0.0041, 400, [980, 60, 45, 50, 70, 40]],
  ['UPVC50', 'UPVC waste pipe 50 mm, 6 m', 'Pipes', 'bar', 1150, 0.007, 300, [1240, 40, 35, 42, 55, 38]],
  ['UPVC110', 'UPVC waste pipe 110 mm, 6 m', 'Pipes', 'bar', 2850, 0.024, 300, [410, 38, 30, 36, 44, 26]],
  ['HDPE63', 'HDPE pipe 63 mm PN10', 'Pipes', 'metre', 390, 0.004, 800, [2200, 100, 0, 200, 300, 250]],
  ['ELB25', 'PPR elbow 25 mm', 'Fittings', 'piece', 48, 0.00006, 3000, [11800, 640, 520, 700, 980, 430]],
  ['TEE25', 'PPR tee 25 mm', 'Fittings', 'piece', 62, 0.00008, 2500, [8900, 520, 410, 560, 740, 380]],
  ['WC01', 'Toilet, close coupled set', 'Sanitary ware', 'set', 24500, 0.28, 60, [148, 9, 7, 8, 6, 4]],
  ['BAS01', 'Wash basin with pedestal', 'Sanitary ware', 'set', 11800, 0.16, 60, [172, 11, 8, 9, 7, 5]],
  ['BTH01', 'Bathtub 170 cm, acrylic', 'Sanitary ware', 'piece', 46000, 0.72, 12, [9, 2, 2, 1, 0, 0]],
  ['SUI01', 'Bathroom suite, five pieces', 'Sanitary ware', 'suite', 68000, 0.62, 15, [31, 3, 2, 2, 1, 1]],
  ['MIX01', 'Basin mixer, chrome', 'Taps and showers', 'piece', 6900, 0.006, 80, [264, 22, 18, 20, 16, 9]],
  ['SHW01', 'Shower set with rail', 'Taps and showers', 'set', 14200, 0.03, 40, [96, 8, 7, 6, 5, 3]],
  ['TIL60', 'Floor tile 60 x 60 cm', 'Tiles', 'm²', 1850, 0.011, 1500, [4860, 180, 140, 210, 160, 130]],
  ['TIL30', 'Wall tile 30 x 60 cm', 'Tiles', 'm²', 1580, 0.0105, 1500, [3920, 160, 120, 180, 150, 110]],
  ['WPR20', 'Waterproofing, 20 kg bucket', 'Waterproofing', 'bucket', 5400, 0.022, 100, [310, 24, 18, 22, 30, 16]],
]
/* Cost as a share of the price. Pipes sell on price, showers and mixers earn more. */
const SHARE: Record<string, number> = { PPR20: 0.76, PPR25: 0.77, PPR32: 0.75, UPVC50: 0.73, UPVC110: 0.79, HDPE63: 0.76, ELB25: 0.63, TEE25: 0.63, WC01: 0.72, BAS01: 0.71, BTH01: 0.75, SUI01: 0.73, MIX01: 0.64, SHW01: 0.66, TIL30: 0.75, WPR20: 0.69 }

export function seed(at = Date.now()): State {
  const day = dayKey(at), d0 = new Date(at); d0.setHours(0, 0, 0, 0)
  const t0 = d0.getTime(), r = rng(2607), pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]
  const ago = (d: number, h = 10) => t0 - d * DAY + h * HOUR
  const hourNow = (at - t0) / HOUR, openNow = hourNow > 8.7 // showrooms open at 8:30
  const today = (f: number) => t0 + (8.5 + (Math.min(18, hourNow) - 8.5) * f) * HOUR

  const skus: Sku[] = SKU.map(([id, name, cat, unit, price, vol, min, st]) => {
    const duty = cat === 'Sanitary ware' ? 0.35 : 0.25, cost = Math.round(price * (SHARE[id] || 0.74)), tax = duty > 0.3 ? 1.505 : 1.394 // supplier price worked back from cost, bulky goods carry more freight
    return { id, name, cat, unit, price, cost, vol, min, duty, usd: +((cost - vol * (14000 * tax + 12000)) / (tax * 164)).toFixed(3), stock: { wh: st[0], sr1: st[1], sr2: st[2], sr3: st[3], sr4: st[4], sr5: st[5] } }
  })

  /* BOQ: item, unit, quantity, rate, progress, spent as a share of earned value, committed */
  const Q: [string, string, string, number, number, number, number, number][] = [
    ['01', 'Excavation and shoring', 'm³', 62000, 950, 100, 1.02, 0],
    ['02', 'Concrete', 'm³', 27000, 16500, 68, 1.01, 9_400_000],
    ['03', 'Reinforcement steel', 'kg', 4050000, 165, 69, 1.08, 14_800_000],
    ['04', 'Formwork', 'm²', 165000, 1250, 66, 1.03, 1_900_000],
    ['05', 'Block walls', 'm²', 78000, 1450, 27, 0.98, 2_100_000],
    ['06', 'Plaster and paint', 'm²', 190000, 780, 8, 1, 0],
    ['07', 'Water and waste pipes', 'm', 64000, 780, 22, 0.97, 0],
    ['08', 'Sanitary ware', 'set', 1150, 48000, 0, 1, 0],
    ['09', 'Floor and wall tiles', 'm²', 92000, 1650, 4, 1, 0],
    ['10', 'Aluminium and glass', 'm²', 21000, 11500, 6, 1.01, 22_000_000],
    ['11', 'Electrical work', 'floor', 32, 5200000, 18, 1.01, 3_700_000],
    ['12', 'Lifts', 'piece', 6, 28000000, 0, 1, 33_600_000],
  ]
  const boq: Boq[] = Q.map(([code, name, unit, qty, rate, done, k, committed]) => ({ code, name, unit, qty, rate, done, committed, variation: 0, onsite: 0, actual: Math.round(qty * rate * done / 100 * k) }))

  /* Apartments: 17 floors with 11 homes = 187. 102 available, 50 reserved, 35 contracted. */
  const units: Unit[] = []
  for (let f = 11; f <= 27; f++) for (let p = 1; p <= 11; p++) {
    const beds = p <= 4 ? 1 : p <= 8 ? 2 : 3, area = beds === 1 ? 86 : beds === 2 ? 122 : 165
    units.push({ id: `${f}${String.fromCharCode(64 + p)}`, floor: f, pos: p, beds, area, price: Math.round(area * (115000 + (f - 11) / 16 * 5000) / 10000) * 10000, status: 'available', disc: 0, pays: [] })
  }
  const order = units.map((u, i) => ({ i, k: r() - (u.floor < 18 ? 0.25 : 0) })).filter(x => !['14C', '18E', '21J'].includes(units[x.i].id)).sort((a, b) => a.k - b.k).map(x => x.i)
  let ref = 48100
  order.slice(0, 35).forEach((i, n) => {
    const u = units[i]; u.status = 'contracted'; u.buyer = `${pick(FIRST)} ${pick(LAST)}`; u.source = pick(['Showroom visit', 'Agent', 'Telegram', 'Referral'])
    const months = 2 + Math.floor(r() * 9), lateBuyer = n % 7 === 3
    const pcts = STAGE_PLAN.slice(0, 3).map(x => x.pct)
    pcts.forEach((p, j) => { if (j === 2 && lateBuyer) return; u.pays.push({ at: ago(Math.max(3, months * 30 - j * 38), 11), amount: Math.round(u.price * p / 100), method: r() < 0.7 ? 'Bank transfer' : 'Bank payment order (CPO)', ref: 'FT' + ref++ }) })
  })
  order.slice(35, 85).forEach((i, n) => {
    const u = units[i]; u.status = 'reserved'; u.buyer = `${pick(FIRST)} ${pick(LAST)}`; u.source = pick(['Showroom visit', 'Agent', 'Telegram', 'Referral', 'Phone'])
    const paid = ago(1 + Math.floor(r() * 27), 12)
    u.pays.push({ at: openNow && n === 4 ? today(0.35) : openNow && n === 9 ? today(0.7) : paid, amount: Math.round(u.price * 0.05), method: 'Bank transfer', ref: 'FT' + ref++ })
  })

  const planNames = Object.keys(PLANS), weights = [0.34, 0.24, 0.14, 0.14, 0.05, 0.05, 0.04]
  const members: Member[] = []
  for (let i = 0; i < 418; i++) {
    let w = r(), pi = 0; while (pi < 6 && w > weights[pi]) { w -= weights[pi]; pi++ }
    const plan = planNames[pi], len = PLANS[plan].days, x = r()
    const left = x < 0.16 ? -Math.ceil(r() * 45) : Math.max(1, Math.ceil(r() * len))
    const end = t0 + left * DAY + 22 * HOUR, start = end - len * DAY
    const m: Member = { id: 'M' + (1001 + i), name: `${pick(FIRST)} ${pick(LAST)}`, phone: '09' + String(10000000 + Math.floor(r() * 89999999)), plan, start, end, paid: PLANS[plan].price, visits: Math.floor(r() * 18), last: left > 0 ? ago(1 + Math.floor(r() * 9), 18) : end - 2 * DAY }
    if (left > 0 && start > at - 200 * DAY && r() < 0.8) m.prevEnd = start
    if (left > 20 && r() < 0.03) m.frozen = ago(4)
    members.push(m)
  }
  members.unshift({ id: 'M1000', name: 'Lensa Tolossa', phone: '0911200300', plan: 'Quarterly', start: ago(94), end: ago(4, 22), paid: 12000, visits: 26, last: ago(5, 18) })

  const at9 = (h: number) => t0 + h * HOUR
  const bk = (n: number, service: string, therapist: string, room: string, h: number, client: string): Booking => ({ id: 'SP' + (410 + n), service, therapist, room, start: at9(h), client, status: at9(h) + 90 * 60e3 < at ? 'done' : at9(h) < at ? 'arrived' : 'booked' })
  const bookings = [
    bk(1, 'Relaxing massage', 'Senait', 'Massage room 1', 9, 'Helen Girma'), bk(2, 'Moroccan bath', 'Rediet', 'Hammam 1', 9.5, 'Saba Desta'),
    bk(3, 'Deep tissue massage', 'Yordanos', 'Massage room 2', 10, 'Robel Alemu'), bk(4, 'Hammam with scrub', 'Eden', 'Hammam 2', 11, 'Tsion Haile'),
    bk(5, 'Hot stone massage', 'Senait', 'Massage room 1', 13, 'Mahlet Kebede'), bk(6, 'Deep tissue massage', 'Kalkidan', 'Massage room 2', 14, 'Daniel Worku'),
    bk(7, 'Relaxing massage', 'Yordanos', 'Massage room 1', 16, 'Ruth Assefa'), bk(8, 'Moroccan bath', 'Rediet', 'Hammam 1', 17, 'Genet Ayele'), bk(9, 'Relaxing massage', 'Senait', 'Massage room 2', 18, 'Kaleb Negash'),
  ]
  const classes = [
    { id: 'C1', name: 'Morning spin', start: at9(6.5), mins: 45, trainer: 'Natnael', cap: 18, booked: 18, names: [] }, { id: 'C2', name: 'Aerobics', start: at9(8), mins: 50, trainer: 'Lidya', cap: 24, booked: 17, names: [] },
    { id: 'C3', name: 'Taekwondo, juniors', start: at9(16), mins: 60, trainer: 'Biruk', cap: 20, booked: 16, names: [] }, { id: 'C4', name: 'Strength basics', start: at9(17.5), mins: 60, trainer: 'Natnael', cap: 14, booked: 13, names: [] },
    { id: 'C5', name: 'Evening spin', start: at9(18.75), mins: 45, trainer: 'Lidya', cap: 18, booked: 15, names: [] },
  ]

  const s: State = {
    v: 13, assets: [], deps: [], people: [], leaves: [], files: [], control: structuredClone(START), day, now: at, seq: 540, reqs: [], receipts: [], backs: [], leads: [
      { id: 'WEB 531', at: ago(1, 20), kind: 'quote', name: 'Sample Site Engineer', phone: '0911003301', note: 'For a house of two floors in Semit.', lines: [{ sku: 'PPR25', qty: 120 }, { sku: 'ELB25', qty: 60 }, { sku: 'WC01', qty: 3 }], status: 'new' },
      { id: 'WEB 529', at: ago(1, 18), kind: 'gym', name: 'Sample New Member', phone: '0911003303', plan: 'Quarterly', status: 'new' },
      { id: 'WEB 527', at: ago(1, 15), kind: 'home', name: 'Sample Family Buyer', phone: '0911003302', beds: 3, floor: 'high', visit: true, status: 'new' }], skus, moves: [], interco: [], ships: [], sales: [], customers: [], cheques: [], closes: [], boq, reports: [], certs: [],
    units, structureFloor: 19, members, bookings, classes, checkins: [], papers: [], slips: [], crew: [], marks: {}, sheet: null, site: {}, issues: [], coached: [], checkups: [], supplies: [], float: FLOAT - 2_800, drops: [], calls: [], buys: [], plan: [], safety: [], faults: [], rounds: [], quotes: [], orders: [], trips: [], lots: [], card: [], counts: [], counted: {}, tasks: [], money: [], log: [],
    history: { trading: [58.4e6, 63.1e6, 60.7e6, 69.8e6, 74.2e6], construction: [], fitness: [2.31e6, 2.42e6, 2.38e6, 2.65e6, 2.74e6] },
    cash: { trading: 38_600_000, construction: 61_200_000, fitness: 3_150_000 }, standin: {},
    journal: [], staff: [], payruns: [], invoices: [], invoiceLine: true, feed: [], keys: [],
  }

  /* Money received by Construction is the sum of real buyer payments in these records, month by month. */
  const mk = (back: number) => { const d = new Date(d0.getFullYear(), d0.getMonth() - back, 1); return dayKey(d.getTime()).slice(0, 7) }
  const allPays = units.flatMap(u => u.pays.map(p => ({ ...p, u: u.id })))
  s.history.construction = [5, 4, 3, 2, 1].map(b => allPays.filter(p => dayKey(p.at).slice(0, 7) === mk(b)).reduce((a, p) => a + p.amount, 0))
  for (const p of allPays) if (dayKey(p.at).slice(0, 7) === mk(0)) s.money.push({ at: p.at, div: 'construction', dir: 'in', amount: p.amount, text: `Buyer payment, home ${p.u}`, ref: 'opening' })
  const share = Math.max(0.06, (d0.getDate() - 1) / 30)
  s.money.push({ at: Math.max(new Date(d0.getFullYear(), d0.getMonth(), 1).getTime(), t0 - DAY), div: 'trading', dir: 'in', amount: Math.round(77e6 * share), text: 'Showroom and credit receipts this month', ref: 'opening' })
  s.money.push({ at: Math.max(new Date(d0.getFullYear(), d0.getMonth(), 1).getTime(), t0 - DAY), div: 'fitness', dir: 'in', amount: Math.round(2.8e6 * share), text: 'Memberships and spa this month', ref: 'opening' })
  for (const [div, a] of [['trading', 54e6], ['construction', 71e6], ['fitness', 1.7e6]] as const) s.money.push({ at: Math.max(new Date(d0.getFullYear(), d0.getMonth(), 1).getTime(), t0 - DAY), div, dir: 'out', amount: Math.round(a * share), text: 'Payments this month', ref: 'opening' })

  /* Shipments */
  const docs = (n: number): [string, boolean][] => ['Proforma invoice', 'Bank approval', 'Insurance certificate', 'Commercial invoice', 'Packing list', 'Bill of lading', 'Certificate of origin', 'Customs declaration'].map((x, i) => [x, i < n])
  const local: [string, number][] = [['Djibouti port and handling', 214000], ['Inland transport', 268000], ['Clearing agent', 65000], ['Bank fees', 88000], ['Unloading', 24000]]
  s.ships = [
    { id: 'SH 2607', supplier: 'Sample supplier A', from: 'Türkiye', stage: 7, eta: ago(1), rate: 164, orderRate: 158, freight: 4600, insurance: 160, local, lines: [{ sku: 'PPR25', qty: 9000 }, { sku: 'UPVC110', qty: 900 }, { sku: 'ELB25', qty: 20000 }, { sku: 'PPR20', qty: 6000 }], docs: docs(8), estimate: 0, booked: 0 },
    { id: 'SH 2608', supplier: 'Sample supplier B', from: 'China', stage: 5, eta: ago(3), rate: 164, orderRate: 160, freight: 5200, insurance: 240, local, lines: [{ sku: 'WC01', qty: 96 }, { sku: 'BAS01', qty: 110 }, { sku: 'BTH01', qty: 14 }], docs: docs(7), estimate: 0, booked: 0 },
    { id: 'SH 2609', supplier: 'Sample supplier C', from: 'India', stage: 3, eta: t0 + 12 * DAY, rate: 164, orderRate: 162, freight: 3900, insurance: 130, local, lines: [{ sku: 'TIL60', qty: 1450 }, { sku: 'TIL30', qty: 1200 }], docs: docs(7), estimate: 0, booked: 0 },
    { id: 'SH 2610', supplier: 'Sample supplier B', from: 'China', stage: 2, eta: t0 + 34 * DAY, rate: 164, orderRate: 163, freight: 4800, insurance: 210, local, lines: [{ sku: 'MIX01', qty: 700 }, { sku: 'SHW01', qty: 420 }, { sku: 'SUI01', qty: 24 }], docs: docs(6), estimate: 0, booked: 0 },
  ]
  for (const h of s.ships) { h.estimate = Math.round(landed(s, { ...h, rate: h.orderRate }).total); h.booked = (h.stage >= 1 ? shipPay(s, h, false).stock : 0) + (h.stage >= 6 ? shipPay(s, h, true).stock : 0) }

  s.customers = [
    { id: 'K1', name: 'Sample Contractor One', limit: 3_000_000, balance: 1_840_000, late: 0, phone: '0911002307', group: 'Project' }, { id: 'K2', name: 'Sample Hotel Project', limit: 5_000_000, balance: 2_260_000, late: 0, phone: '0911002305', group: 'Project' },
    { id: 'K3', name: 'Sample Hardware Shop, Adama', limit: 1_200_000, balance: 1_065_000, late: 41, phone: '0911002309', group: 'Trade' }, { id: 'K4', name: 'Sample Builder Two', limit: 2_000_000, balance: 720_000, late: 12, phone: '0911002308', group: 'Project' },
  ]
  s.cheques = [
    { id: 'CQ 118', customer: 'Sample Contractor One', bank: 'Bank A', amount: 640_000, due: ago(0), status: 'held' }, { id: 'CQ 119', customer: 'Sample Hotel Project', bank: 'Bank B', amount: 1_150_000, due: t0 + 9 * DAY, status: 'held' },
    { id: 'CQ 114', customer: 'Sample Builder Two', bank: 'Bank C', amount: 310_000, due: ago(2), status: 'deposited' }, { id: 'CQ 109', customer: 'Sample Hardware Shop, Adama', bank: 'Bank A', amount: 285_000, due: ago(8), status: 'bounced' },
  ]
  const sale = (n: number, loc: string, f: number, customer: string, k: string, qty: number, disc: number, method: string) => {
    const net = Math.round(skus.find(x => x.id === k)!.price * qty * (1 - disc / 100)), total = Math.round(net * 1.15)
    s.sales.push({ id: 'S ' + (8800 + n), loc, at: today(f), customer, sku: k, qty, disc, net, total, method, status: 'done' })
    if (method !== 'Credit' && method !== 'Cheque') s.money.push({ at: today(f), div: 'trading', dir: 'in', amount: total, text: `Sale S ${8800 + n}`, ref: 'opening' })
  }
  if (openNow) { sale(1, 'sr1', 0.2, 'Walk in', 'MIX01', 2, 0, 'Cash'); sale(2, 'sr1', 0.35, 'Walk in', 'WC01', 1, 0, 'Telebirr'); sale(3, 'sr2', 0.4, 'Walk in', 'PPR20', 60, 0, 'Cash')
  sale(4, 'sr3', 0.5, 'Sample Contractor One', 'UPVC50', 30, 4, 'Credit'); sale(5, 'sr4', 0.55, 'Walk in', 'ELB25', 300, 0, 'Cash'); sale(6, 'sr1', 0.7, 'Walk in', 'TIL60', 26, 3, 'Bank transfer'); sale(7, 'sr5', 0.8, 'Walk in', 'WPR20', 6, 0, 'Cash') }
  const yday = dayKey(t0 - DAY / 2)
  s.closes = [
    { loc: 'sr1', day: yday, expected: 48_300, counted: 48_300, reason: '', by: 'seller' }, { loc: 'sr2', day: yday, expected: 36_750, counted: 35_250, reason: 'Change given twice, being checked', by: 'seller2' },
    { loc: 'sr3', day: yday, expected: 52_100, counted: 52_100, reason: '', by: 'seller3' }, { loc: 'sr4', day: yday, expected: 91_400, counted: 91_400, reason: '', by: 'seller4' }, { loc: 'sr5', day: yday, expected: 22_600, counted: 22_600, reason: '', by: 'seller5' },
  ]

  /* Transfers */
  const mv = (id: string, to: string, status: Move['status'], d: number, lines: Move['lines'], extra: Partial<Move> = {}): Move => ({ id, to, status, at: ago(d), sentAt: status !== 'approved' ? ago(d, 14) : undefined, gotAt: status === 'received' ? ago(d, 17) : undefined, lines, ...extra })
  s.moves = [
    mv('TR 311', 'sr2', 'approved', 1, [{ sku: 'HDPE63', qty: 200 }, { sku: 'WC01', qty: 4 }]),
    mv('TR 310', 'sr1', 'dispatched', 1, [{ sku: 'BAS01', qty: 6 }, { sku: 'SHW01', qty: 4 }]),
    mv('TR 309', 'sr4', 'received', 4, [{ sku: 'ELB25', qty: 600, got: 600, broken: 0 }]),
    mv('TR 306', 'site', 'received', 9, [{ sku: 'PPR25', qty: 420, got: 420, broken: 0 }, { sku: 'UPVC110', qty: 90, got: 90, broken: 0 }], { boq: '07', place: 'Floor 11' }),
  ]
  const p306 = 420 * Math.round(skus[1].cost * 1.08) + 90 * Math.round(skus[4].cost * 1.08)
  s.interco = [{ id: 'IC 41', move: 'TR 306', at: ago(9), sold: p306, bought: p306, credit: 0, paid: 0, cost: 420 * skus[1].cost + 90 * skus[4].cost }]

  /* Requests already on the way */
  const req = (id: string, type: ReqType, div: Req['div'], by: RoleId, title: string, why: string, amount: number, d: number, data: any, lines: [string, string][], doneSteps = 0): Req => {
    const q: Req = { id, type, div, title, why, amount, by, at: ago(d, 9), steps: buildRoute(type, amount, by), status: 'waiting', version: 1, data, lines }
    for (let i = 0; i < doneSteps; i++) Object.assign(q.steps[i], { status: 'done', by: q.steps[i].role, at: ago(d, 11 + i), print: fingerprint(q), note: '' })
    if (q.steps.every(x => x.status === 'done')) q.status = 'approved'
    s.reqs.push(q); return q
  }
  const cert = (id: string, contractor: string, b: string, gross: number, d: number, done: number) => {
    const q = req('RQ ' + id, 'payment_cert', 'construction', 'qs', `${contractor}, certificate ${id}`, 'Measured on site and agreed with the contractor.', gross, d, { cert: 'IPC ' + id }, certLines(gross), done)
    s.certs.push({ id: 'IPC ' + id, contractor, boq: b, gross, status: q.status === 'approved' ? 'approved' : 'waiting', reqId: q.id, at: ago(d) })
  }
  cert('27', 'Sample Structure Contractor', '04', 7_860_000, 2, 4); cert('28', 'Sample Block Work Team', '05', 1_420_000, 1, 2); cert('26', 'Sample Electrical Contractor', '11', 2_350_000, 6, 4)
  const poLines = [{ sku: 'BTH01', qty: 120 }, { sku: 'WC01', qty: 320 }], poAmt = Math.round(poLines.reduce((a, l) => a + l.qty * skus.find(k => k.id === l.sku)!.usd, 0) * 164)
  req('RQ 531', 'purchase_order', 'trading', 'importer', 'Import order, bathtubs and toilets', 'Bathtubs are below the safe level in every showroom.', poAmt, 1, { supplier: 'Sample supplier B', from: 'China', lines: poLines }, [['Bathtub 170 cm, acrylic', '120 pieces'], ['Toilet, close coupled set', '320 sets'], ['Goods at 164 birr per dollar', birr(poAmt)]], 2)
  req('RQ 533', 'variation', 'construction', 'pm', 'Extra waterproofing in basement 4', 'Ground water was found higher than the soil report said.', 1_180_000, 2, { boq: '01' }, [['Extra area', '640 m²'], ['Added to budget line', 'Excavation and shoring']], 1)
  req('RQ 535', 'gym_refund', 'fitness', 'reception', 'Refund for a moved member', 'The member is moving to Hawassa and asked to end an annual plan.', 14_500, 0, { member: members[7].id }, [['Unused days', 'Agreed with the member'], ['Paid back by', 'Bank transfer']], 1)
  req('RQ 524', 'stock_adjust', 'trading', 'store', 'Broken tiles written off', 'Eleven boxes were crushed by a forklift.', 29_304, 7, { sku: 'TIL60', loc: 'wh', qty: -16 }, [['Floor tile 60 x 60 cm', 'minus 16 m²'], ['Location', 'Main warehouse']], 1)

  s.reports = [
    { id: 'DR 188', at: ago(1, 17), boq: '05', add: 0.5, workers: 164, text: 'Block walls closed on floor 12, east side. Two mixers working.', status: 'submitted' },
    { id: 'DR 187', at: ago(2, 17), boq: '02', add: 0.6, workers: 171, text: 'Floor 19 slab poured, 212 m³. Test cubes taken.', status: 'verified' },
  ]
  s.tasks = [
    { id: 'IN 61', from: 'coo', to: 'md_trading', title: 'Clear shipment SH 2608 this week', text: 'Toilets and basins are waiting at customs. Tell me what is blocking the declaration.', due: t0 + 2 * DAY, at: ago(1), status: 'accepted' },
    { id: 'IN 60', from: 'cfo', to: 'md_construction', title: 'Call the late apartment buyers', text: 'Agree a date with each one and record it.', due: ago(1), at: ago(6), status: 'sent' },
    { id: 'IN 58', from: 'ceo', to: 'md_fitness', title: 'Plan the January renewal offer', text: 'One page, with the price and the end date.', due: ago(2), at: ago(12), status: 'done', proof: 'Offer agreed: 10% off a half year plan when renewed before it ends.' },
  ]
  s.log = [
    { at: ago(1, 14), role: 'store', text: 'Sent TR 310 to Showroom 1', ref: 'TR 310' }, { at: ago(1, 11), role: 'fin_trading', text: 'Checked RQ 531', ref: 'RQ 531' },
    { at: ago(2, 17), role: 'pm', text: 'Verified daily report DR 187', ref: 'DR 187' }, { at: ago(9, 17), role: 'engineer', text: 'Confirmed TR 306 on site', ref: 'TR 306' },
  ]

  /* Staff. Jobs follow public adverts and normal practice; names and pay are invented. */
  const J: [string, State['staff'][0]['div'], number, number, number][] = [
    ['Import officer', 'trading', 32000, 2200, 1], ['Warehouse keeper', 'trading', 18500, 1600, 1], ['Inventory controller', 'trading', 24000, 1800, 1], ['Dispatch officer', 'trading', 19000, 1700, 1], ['Driver', 'trading', 14000, 1500, 3], ['Showroom sales', 'trading', 14500, 1500, 5], ['Cashier', 'trading', 13800, 1500, 3], ['Finance head', 'trading', 45000, 3000, 1], ['Accountant', 'trading', 26000, 2200, 1], ['Bookkeeper', 'trading', 16500, 1600, 1], ['Showroom supervisor', 'trading', 22000, 1800, 5], ['Collection officer', 'trading', 17500, 1800, 1], ['Driver', 'trading', 12500, 1200, 2], ['Loader', 'trading', 8200, 1000, 4],
    ['Project manager', 'construction', 68000, 4000, 1], ['Site engineer', 'construction', 42000, 3000, 2], ['Finance head', 'construction', 48000, 3000, 1], ['Accountant', 'construction', 27000, 2200, 1], ['Bookkeeper', 'construction', 16500, 1600, 1], ['Cashier', 'construction', 13800, 1500, 1], ['Quantity surveyor', 'construction', 38000, 2600, 1], ['Foreman', 'construction', 24000, 2000, 1], ['Purchaser', 'construction', 19000, 2400, 1], ['Timekeeper', 'construction', 11500, 1200, 1], ['Sales manager', 'construction', 34000, 3000, 1], ['Site store keeper', 'construction', 17500, 1500, 1], ['Sales agent', 'construction', 16000, 2000, 3], ['Site guard', 'construction', 7600, 900, 3],
    ['Gym supervisor', 'fitness', 24000, 2000, 1], ['Finance head', 'fitness', 38000, 2600, 1], ['Accountant', 'fitness', 24000, 2000, 1], ['Bookkeeper', 'fitness', 15500, 1500, 1], ['Cashier', 'fitness', 13000, 1400, 2], ['Attendant', 'fitness', 9800, 1000, 2], ['Reception', 'fitness', 13000, 1400, 2], ['Trainer', 'fitness', 17000, 1500, 3], ['Therapist', 'fitness', 14800, 1500, 5], ['Cleaner', 'fitness', 7200, 900, 3],
  ]
  let e = 0
  for (const [job, div, basic, transport, n] of J) for (let i = 0; i < n; i++) { e++; s.staff.push({ id: 'E' + (100 + e), name: `${pick(FIRST)} ${pick(LAST)}`, job, div, basic: basic + i * 400, transport, account: '•••• ' + (2100 + e * 37), absent: e % 11 === 4 ? 1 : 0, overtime: e % 6 === 2 ? 8 : 0 }) }
  const last = mk(1)
  s.payruns = [{ id: 'PR ' + last, month: last, status: 'paid', at: ago(d0.getDate() + 1, 15), rows: s.staff.map(x => payRow({ ...x, absent: 0, overtime: x.overtime / 2 })) }]

  /* A normal day so far: people come in to train. */
  const inside = s.members.filter(m => m.id !== 'M1000' && !m.frozen && m.end > at + DAY)
  for (let i = 0; i < 74 && i < inside.length; i++) { const h = i % 3 === 0 ? 6 + (i * 0.618 % 1) * 3 : i % 3 === 1 ? 9 + (i * 0.414 % 1) * 7.5 : 16.5 + (i * 0.732 % 1) * 4, m = inside[(i * 5) % inside.length]; if (h < hourNow && !s.checkins.some(c => c.id === m.id)) { const w = t0 + h * HOUR; s.checkins.push({ at: w, id: m.id, ok: true, why: '' }); m.visits++; m.last = w } }
  s.checkins.sort((a, b) => b.at - a.at)
  /* Invoices for today's sales, and the bank's own list */
  s.sales.forEach((x, i) => { const v: State['invoices'][0] = { id: 'INV ' + (301 + i), div: 'trading', at: x.at, kind: 'invoice', to: x.customer, what: `${x.qty} ${skus.find(k => k.id === x.sku)!.name}`, net: x.net, vat: x.total - x.net, total: x.total, ref: x.id, status: 'registered' }; v.reg = testReg(v); s.invoices.unshift(v) })
  const recent = [...allPays].sort((a, b) => b.at - a.at).slice(0, 6)
  s.feed = recent.map((p, i) => ({ id: 'BL ' + (71 + i), div: 'construction' as const, at: p.at, text: 'Transfer received', ref: p.ref, amount: p.amount, status: 'matched' as const, note: `Home ${p.u}` }))
  const lateU = units.find(u => unitOverdue(s, u) > 0)
  if (lateU) s.feed.unshift({ id: 'BL 80', div: 'construction', at: ago(1, 15), text: `Transfer from ${lateU.buyer!.split(' ')[0].toUpperCase()}`, ref: 'FT60412', amount: unitOverdue(s, lateU), status: 'open' })
  const lateB = units.filter(u => unitOverdue(s, u) > 0)[1]
  if (lateB) s.receipts.push({ id: 'HP 31', unit: lateB.id, at: ago(1, 16), amount: unitOverdue(s, lateB), method: 'Bank transfer', ref: 'FT60430', by: 'agent', status: 'sent' })
  s.feed.unshift({ id: 'BL 81', div: 'trading', at: ago(1, 16), text: 'Monthly bank charge', ref: 'CHG1224', amount: -1850, status: 'open' })
  tradeWork(s, t0, at)
  seedAssets(s, t0); seedLeave(s, at); for (const k of s.skus) k.ean = EAN[k.id]
  for (const p of s.payruns) for (const r of p.rows) r.name = s.staff.find(e => e.id === r.id)!.name
  opening(s)
  staffWork(s, t0, at)
  return s
}

/* Papers, day workers, the site store, check ups and spa products. All names and amounts are invented. */
function staffWork(s: State, t0: number, at: number) {
  const early = (d: number, h: number) => t0 - d * DAY + h * HOUR
  const P: [State['papers'][0]['div'], 'goods' | 'service', string, string, string, number, boolean, boolean, string, State['papers'][0]['status'], number][] = [
    ['trading', 'service', '0418', 'Sample Transport', 'Truck to Showroom 4', 18_500, true, true, '5210', 'entered', 1], ['trading', 'goods', '2291', 'Sample Stationery', 'Receipt books and paper', 6_400, true, true, '5200', 'entered', 1],
    ['construction', 'service', '0077', 'Sample Crane Service', 'Crane check and oil', 42_000, true, true, '5220', 'entered', 1], ['fitness', 'service', '1130', 'Sample Laundry', 'Towels, two weeks', 12_600, true, false, '5220', 'entered', 1],
    ['trading', 'goods', '5512', 'Sample Print House', 'Showroom signs', 27_000, true, true, '5230', 'returned', 1], ['construction', 'goods', '3304', 'Sample Safety Supply', 'Helmets and gloves', 36_500, true, true, '5200', 'posted', 6], ['trading', 'service', '0391', 'Sample Security', 'Guards, December', 54_000, true, true, '5200', 'posted', 12], ['fitness', 'goods', '8820', 'Sample Water Supply', 'Drinking water', 7_800, true, true, '5200', 'posted', 3], ['trading', 'service', '0447', 'Sample Truck Care', 'New engine, delivery truck', 265_000, true, true, '5220', 'posted', 2], ['fitness', 'goods', '2207', 'Sample Sport House', 'Two rowing machines', 160_000, true, true, '1500', 'posted', 2],
  ]
  P.forEach(([div, kind, doc, party, what, net, vat, tin, acc, status, d], i) => {
    const v = vat ? Math.round(net * 0.15) : 0, p = { id: 'BI ' + (201 + i), batch: 'BT 19' + d, div, kind, doc, party, what, tin, acc, net, vat: v, wht: withheld(kind, net, tin), at: early(d, 15), due: early(d, 15) + (status === 'posted' ? 14 : 30) * DAY, by: BOOK[div], status, note: status === 'returned' ? 'The paper says 26,000. Please check the amount.' : undefined }
    s.papers.push(p); if (status === 'posted') book(s, div, p.id, `${what}, ${party}`, [[acc, net], [1600, v], [2120, -p.wht], [2000, -(net + v - p.wht)]])
  })
  const N = ['Ashenafi Tola', 'Bekele Worku', 'Chala Desta', 'Desta Girma', 'Endale Haile', 'Fekadu Lemma', 'Gemechu Bekele', 'Habtamu Ayele', 'Iyasu Tefera', 'Jemal Abdu', 'Kebede Alemu', 'Lemi Regassa', 'Mulu Tadesse', 'Negash Kebede', 'Obsa Tolossa', 'Petros Yilma', 'Roba Hassen', 'Shimelis Assefa', 'Tigist Bekele', 'Worknesh Demissie']
  const T: [string, string, number][] = [['Concrete team', 'Steel fixer', 950], ['Block team', 'Mason', 900], ['Pipe team', 'Plumber', 1000], ['General help', 'Helper', 450]]
  s.crew = N.map((name, i) => { const [team, trade, rate] = T[Math.floor(i / 5)]; return { id: 'W' + (11 + i), name, team, trade: i % 5 > 2 && rate > 500 ? 'Helper' : trade, rate: i % 5 > 2 && rate > 500 ? 450 : rate } })
  s.crew.slice(0, 5).forEach((w, i) => { s.marks[w.id] = { d: i === 3 ? 0.5 : 1, ot: 0 } })
  s.site = { PPR25: 260, UPVC110: 34 }
  s.issues = [{ id: 'SI 41', at: early(1, 9), sku: 'PPR25', qty: 160, kind: 'out', to: 'Pipe team', place: 'Floor 11' }, { id: 'SI 40', at: early(2, 10), sku: 'UPVC110', qty: 56, kind: 'out', to: 'Pipe team', place: 'Floor 11' }]
  const mem = s.members.filter(m => m.id !== 'M1000' && !m.frozen && m.end > at + 7 * DAY).slice(3, 15); s.coached = mem.map(m => m.id)
  mem.forEach((m, i) => { const w = 58 + (i * 7) % 34, d = 9 + (i * 11) % 41; s.checkups.push({ id: 'CU ' + (61 + i), member: m.id, at: early(d, 17), weight: w, waist: 70 + (i * 5) % 28, push: 8 + (i * 3) % 24 }, { id: 'CU ' + (31 + i), member: m.id, at: early(d + 35, 17), weight: w + 1.4, waist: 72 + (i * 5) % 28, push: 6 + (i * 3) % 24 }) })
  /* The money team, collection, small purchases, the foreman's plan and the gym floor */
  const y = early(1, 19), yd = dayKey(y)
  s.closes.push({ loc: 'gym', day: yd, expected: 31_300, counted: 31_300, reason: '', by: 'cashier_fitness' }, { loc: 'office', day: yd, expected: 37_200, counted: 37_200, reason: '', by: 'cashier_construction' })
  s.drops = [{ id: 'BD 21', at: y, loc: 'sr1', amount: 48_300, ref: 'DP40118', by: 'cashier', status: 'sent' }, { id: 'BD 20', at: y, loc: 'gym', amount: 31_300, ref: 'DP40092', by: 'cashier_fitness', status: 'sent' }]
  s.slips = [{ id: 'PC 32', at: early(1, 11), loc: 'sr1', to: 'Taxi driver', what: 'Sample tiles to a customer', acc: '5210', amount: 450, filed: false }, { id: 'PC 31', at: early(1, 10), loc: 'office', to: 'Hardware shop', what: 'Nails and wire', acc: '5200', amount: 2_800, filed: false }, { id: 'PC 30', at: early(1, 15), loc: 'gym', to: 'Cleaning shop', what: 'Mop heads', acc: '5220', amount: 620, filed: false }]
  s.calls = [{ id: 'CL 12', at: early(3, 11), div: 'trading', key: 'K4', name: 'Sample Builder Two', text: 'Will pay half by bank this week.', promise: t0 + 2 * DAY, by: 'collector' }]
  s.buys = [
    { id: 'BY 44', div: 'construction', at: early(1, 9), what: 'Tie wire', qty: 60, unit: 'kg', place: 'Floor 19', by: 'foreman', quotes: [], status: 'asked' },
    { id: 'BY 43', div: 'construction', at: early(2, 10), what: 'Diesel for the generator', qty: 400, unit: 'litres', place: 'Site yard', by: 'engineer', quotes: [{ party: 'Sample Fuel One', price: 52_000 }, { party: 'Sample Fuel Two', price: 49_600 }, { party: 'Sample Fuel Three', price: 53_200 }], status: 'quoted' },
    { id: 'BY 42', div: 'construction', at: early(4, 10), what: 'Work gloves', qty: 80, unit: 'pairs', place: 'Site store', by: 'site_store', quotes: [{ party: 'Sample Safety Supply', price: 14_400 }, { party: 'Sample Work Wear', price: 13_200 }, { party: 'Sample Market Shop', price: 15_000 }], pick: 1, status: 'agreed' },
    { id: 'BY 41', div: 'construction', at: early(2, 14), what: 'Safety net for floors 19 and 20', qty: 420, unit: 'm²', place: 'Floor 19', by: 'foreman', quotes: [{ party: 'Sample Safety Supply', price: 138_000 }, { party: 'Sample Net Works', price: 151_000 }, { party: 'Sample Work Wear', price: 146_500 }], pick: 0, status: 'boss' },
    { id: 'BY 40', div: 'fitness', at: early(1, 16), what: 'Locker keys and locks', qty: 24, unit: 'pieces', place: 'Changing rooms', by: 'attendant', quotes: [], status: 'asked' },
    { id: 'BY 39', div: 'fitness', at: early(3, 12), what: 'Treadmill belt', qty: 1, unit: 'piece', place: 'Gym floor', by: 'sup_fitness', quotes: [{ party: 'Sample Machine Care', price: 38_500 }, { party: 'Sample Sport House', price: 44_000 }, { party: 'Sample Parts Shop', price: 36_000 }], status: 'quoted' },
  ]
  /* Spa clients who already paid today, and one who waits at the cashier */
  const spa = s.bookings.filter(b => b.status === 'done' && dayKey(b.start) === s.day), wait = [...spa].reverse().find(b => b.therapist !== 'Senait')
  for (const [i, b] of spa.entries()) {
    if (b === wait) { b.status = 'arrived'; b.ready = b.start + SERVICES[b.service].mins * 60e3; continue }
    const t = SERVICES[b.service].price, v = splitVat(t), cash = i % 2 === 0; b.ready = b.start; s.money.push({ at: b.start + SERVICES[b.service].mins * 60e3, div: 'fitness', dir: 'in', amount: t, text: `${b.service}, ${b.client}`, ref: b.id, cash }); book(s, 'fitness', b.id, `${b.service}, ${b.client}`, [[cash ? 1000 : 1010, t], [4110, -v.net], [2100, -v.vat]])
  }
  s.plan = [{ team: 'Concrete team', work: 'Steel for the next slab', place: 'Floor 20' }, { team: 'Block team', work: 'Block walls, west side', place: 'Floor 12' }, { team: 'Pipe team', work: 'Waste pipes in the shafts', place: 'Floor 11' }]
  s.safety = ['Everybody wears a helmet and boots']
  s.faults = [{ id: 'FT 9', at: early(1, 18), what: 'Treadmill 4 stops by itself', place: 'Gym floor', by: 'attendant' }, { id: 'FT 8', at: early(3, 9), what: 'Shower 2 was leaking', place: 'Men, changing room', by: 'attendant', fixed: early(3, 15), how: 'New seal fitted.' }]
  if (at > t0 + 7.2 * HOUR) s.rounds = [{ id: 'RD 71', at: t0 + 7 * HOUR, sauna: 82, steam: 44, ok: ['Floors are dry and clean', 'Showers and lockers are clean', 'Machines are wiped', 'Towels are filled up'] }]
  s.supplies = [{ id: 'oil', name: 'Massage oil', unit: 'ml', left: 3200, min: 1000 }, { id: 'soap', name: 'Black soap', unit: 'g', left: 640, min: 800 }, { id: 'scrub', name: 'Body scrub', unit: 'g', left: 2100, min: 600 }, { id: 'glove', name: 'Scrub glove', unit: 'pieces', left: 46, min: 20 }, { id: 'towel', name: 'Clean towels', unit: 'pieces', left: 88, min: 40 }]
}

/* Proformas, orders on every desk, tile lots, 30 days of stock cards and an older count. All invented. */
function tradeWork(s: State, t0: number, at: number) {
  const early = (d: number, h: number) => t0 - d * DAY + h * HOUR, price = (k: string) => s.skus.find(x => x.id === k)!.price, r = rng(911)
  const Q = (id: string, customer: string, phone: string, d: number, disc: number, status: State['quotes'][0]['status'], L: [string, number][], extra: Partial<State['quotes'][0]> = {}) => { const lines = L.map(([sku, qty]) => ({ sku, qty, price: price(sku) })), q = { id, at: early(d, 10), by: 'seller' as const, customer, phone, disc, lines, ...sum(lines, disc), until: early(d, 10) + QUOTE_DAYS * DAY, status, ...extra }; s.quotes.push(q); return q }
  const O = (id: string, q: State['quotes'][0], d: number, place: string, want: number, pay: 'Bank transfer' | 'Credit', ok: boolean, got: 'all' | 'none', ref?: string) => { s.orders.push({ id, at: early(d, 14), by: 'seller', quote: q.id, customer: q.customer, phone: q.phone, place, want: early(-want, 17), pay, ref, ok: ok ? early(d, 15) : undefined, lines: q.lines.map(l => ({ ...l, got: got === 'all' ? l.qty : 0 })), disc: q.disc, total: q.total, billed: got === 'all' ? q.total : 0, status: got === 'all' ? 'done' : 'open' }) }
  Q('PF 64', 'Sample Guest House, Bole', '0911002301', 1, 4, 'sent', [['WC01', 12], ['BAS01', 12], ['SHW01', 12], ['TIL60', 90]], { doc: 'RFQ 7', tin: '0000000064' })
  Q('PF 63', 'Sample School Project', '0911002302', 1, 8, 'boss', [['TIL60', 320], ['WPR20', 14]], { ask: 'showroom' })
  Q('PF 62', 'Sample Cafe, Piassa', '0911002303', 9, 0, 'lost', [['MIX01', 6], ['BAS01', 6]], { why: 'Bought a cheaper brand in Merkato.' })
  O('SO 75', Q('PF 61', 'Sample Clinic, Adama', '0911002304', 3, 0, 'won', [['PPR32', 150], ['ELB25', 400], ['MIX01', 10]]), 1, 'Adama, Kebele 04, clinic site', 2, 'Bank transfer', false, 'none', 'FT81204')
  O('SO 74', Q('PF 60', 'Sample Hotel Project', '0911002305', 4, 0, 'won', [['TIL60', 260], ['TIL30', 200], ['WC01', 18]], { doc: 'PO 118' }), 1, 'Bole, hotel site, gate 2', 1, 'Credit', true, 'none')
  O('SO 73', Q('PF 59', 'Sample Villa Owner', '0911002306', 5, 3, 'won', [['SUI01', 1], ['BTH01', 1], ['MIX01', 4]]), 2, 'Ayat, villa 214', 0, 'Bank transfer', true, 'none', 'FT80977')
  O('SO 72', Q('PF 58', 'Sample Contractor One', '0911002307', 5, 0, 'won', [['UPVC110', 60], ['UPVC50', 80]]), 2, 'Gerji, block 7', 0, 'Credit', true, 'none')
  O('SO 70', Q('PF 56', 'Sample School Project', '0911002302', 12, 0, 'won', [['TIL30', 180], ['WC01', 14]]), 9, 'Kality, school site', -6, 'Bank transfer', true, 'all', 'FT79310')
  O('SO 69', Q('PF 55', 'Sample Builder Two', '0911002308', 16, 2, 'won', [['WC01', 10], ['BAS01', 10]]), 14, 'Summit, block 3', -12, 'Credit', true, 'all')
  const T = (id: string, order: string, status: 'picked' | 'road' | 'done', when: number, truck: number, lines: State['trips'][0]['lines'], extra: Partial<State['trips'][0]> = {}) => s.trips.push({ id, order, at: when - HOUR, status, lines, ...(status === 'picked' ? {} : { truck: TRUCKS[truck].id, driver: TRUCKS[truck].driver, sentAt: when }), ...(status === 'done' ? { gotAt: when + 3 * HOUR } : {}), ...extra })
  T('DN 53', 'SO 73', 'picked', early(1, 16), 0, [{ sku: 'SUI01', qty: 1 }, { sku: 'BTH01', qty: 1 }, { sku: 'MIX01', qty: 4 }]); T('DN 52', 'SO 72', 'road', Math.max(t0, at - 90 * 60e3), 1, [{ sku: 'UPVC110', qty: 60 }, { sku: 'UPVC50', qty: 80 }])
  T('DN 51', 'SO 69', 'done', early(11, 10), 0, [{ sku: 'WC01', qty: 1, got: 1, broken: 0 }], { receiver: 'Mulugeta, site office', slip: 'SL 0412' }); T('DN 50', 'SO 70', 'done', early(7, 9), 1, [{ sku: 'TIL30', qty: 180, lot: 'T30 11', got: 180, broken: 0 }, { sku: 'WC01', qty: 14, got: 14, broken: 0 }], { receiver: 'Tigist, store', slip: 'SL 0417' }); T('DN 49', 'SO 69', 'done', early(13, 9), 1, [{ sku: 'WC01', qty: 10, got: 9, broken: 1 }, { sku: 'BAS01', qty: 10, got: 10, broken: 0 }], { receiver: 'Mulugeta, site office', slip: 'SL 0409' })
  const wh = (k: string) => s.skus.find(x => x.id === k)!.stock.wh
  s.lots = [{ sku: 'TIL60', lot: 'T60 07', shade: 'B2', cal: '9', bin: 'D 01', qty: 3100 }, { sku: 'TIL60', lot: 'T60 09', shade: 'B3', cal: '9', bin: 'D 02', qty: wh('TIL60') - 3100 }, { sku: 'TIL30', lot: 'T30 11', shade: 'A1', cal: '4', bin: 'D 03', qty: 2600 }, { sku: 'TIL30', lot: 'T30 12', shade: 'A1', cal: '5', bin: 'D 04', qty: wh('TIL30') - 2600 }]
  /* Cards: known papers first, then the normal transfers of a month, then the balance worked back from today */
  const line = (when: number, sku: string, doc: string, text: string, qty: number, by: 'store' | 'dispatch' = 'store') => s.card.push({ at: when, sku, doc, text, qty, left: 0, by })
  for (const m of s.moves) if (m.sentAt) for (const l of m.lines) line(m.sentAt, l.sku, m.id, m.to === 'site' ? `To the site, ${m.place}` : `To Showroom ${m.to.slice(2)}`, -l.qty)
  for (const t of s.trips) if (t.sentAt) for (const l of t.lines) line(t.sentAt, l.sku, t.id, `To ${s.orders.find(o => o.id === t.order)!.customer}`, -l.qty, 'dispatch')
  s.skus.forEach((k, i) => { if (k.id === 'TEE25' || k.id === 'BTH01') return; for (let n = 0; n < 5; n++) line(early(3 + n * 6 + (i % 3), 9 + (i + n) % 7), k.id, `TR ${304 - n * 9 - (i % 8)}`, `To Showroom ${1 + (i + n) % 5}`, -Math.max(1, Math.round(k.min * (0.08 + r() * 0.08)))) })
  s.card.sort((a, b) => b.at - a.at)
  for (const k of s.skus) { let have = k.stock.wh; for (const c of s.card) if (c.sku === k.id) { c.left = have; have -= c.qty } s.card.push({ at: early(34, 8), sku: k.id, doc: 'Opening', text: 'Balance brought in', qty: have, left: have, by: 'store' }) }
  s.counts = [{ id: 'CT 18', at: early(6, 9), done: early(6, 15), status: 'closed', rows: [{ sku: 'MIX01', sys: 282, got: 282 }, { sku: 'ELB25', sys: 12_400, got: 12_360 }, { sku: 'WPR20', sys: 318, got: 318 }, { sku: 'SHW01', sys: 104, got: 104 }], note: 'One open box was mixed with another size.' }]
  s.skus.forEach((k, i) => { s.counted[k.id] = early(8 + (i * 7) % 52, 15) }); for (const x of s.counts[0].rows) s.counted[x.sku] = early(6, 15)
}
