import { gear, here, KINDS, ofDiv, ranFor, ready, unlabelled, wearNow, worth } from './assets'
import { isEan } from './codes'
import { filesOf, MAX, mayFile, PER, DAILY, settled, TYPES } from './files'
import { balance, count, decider, KINDS as LEAVES, live, maySay, meIn, next, okDay, person, sickUsed } from './leave'
import { LEAD } from './web'
import { askWhom, below, chain, DISC_TOP, doorShut, fixedPage, GOALS, may, offer, overOf, PAGE_NAME, setsAccess, setsGoal } from './control'
import { KEEP_MAX, RETURN_DAYS, COUNT_MAX, creditRoom, expired, kgOf, onRoad, OWN, owed, picked, QUOTE_DAYS, sum, TRUCKS } from './flow'
import { roll } from './days'
import { checker, filingOf, isTin, KINDS_TAX, maker, markOf, report, TAX, taxMonths, vatOf } from './tax'
import type { Div, Filing, QLine, Req, ReqType, RoleId, State, TaxKind } from './types'
import { payMonth, ACC, bal, earnedNow, invoice, LOCKED, payRow, payStaff, paySum, post as book, shipPay, splitVat, testReg } from './books'
import { base, GROUPS, items, locOf, priceFor, saleText, LIMITS, REQ_NAME, BUYER, BUY_HEAD, BUY_MAX, FLOAT, HEAD, mayPay, okNext, BOOK, FIN, ROUND_OK, SAFETY, TILL, TILLS, keepsBooks, PAPER_ACC, SLIP_ACC, SLIP_MAX, TEAMS, toPay, USE, wage, withheld, goods, cashOf, icBalance, available, birr, boqLeft, br, budget, buildRoute, canDecide, certLines, certPay, clash, closedToday, current, DAY, dayKey, DIV, expectedCash, fingerprint, HOUR, landed, LOCS, mState, netPrice, num, PAY_METHODS, PLANS, role, schedule, SERVICES, SHOWROOMS, siteP, sku, STAGES, unitPaid } from './rules'

export class RuleError extends Error {}
const need = (ok: any, msg: string) => { if (!ok) throw new RuleError(msg) }
const posInt = (n: any, what: string) => need(Number.isInteger(n) && n > 0, `${what} must be a whole number above zero.`)
const only = (who: RoleId, ...r: RoleId[]) => need(r.includes(who) || r.includes(base(who)), `Only the ${r.map(x => role(x).title).join(' or ')} can do this.`)
/* The five showrooms do the same work, each with its own papers. */
const ours = (who: RoleId, by: RoleId) => need(locOf(who) === locOf(by), `This belongs to ${LOCS[locOf(by)]}.`)
const id = (s: State, p: string) => `${p} ${++s.seq}`
const log = (s: State, who: RoleId, text: string, ref: string) => { s.log.unshift({ at: s.now, role: who, text, ref }) }

/* Every piece that enters or leaves the warehouse passes here, so the stock card is always complete. */
function shelf(s: State, who: RoleId, k: string, n: number, doc: string, text: string, lot?: string) {
  const x = sku(s, k); need(x.stock.wh + n >= 0, `The warehouse has only ${num(x.stock.wh)} of ${x.name}.`); x.stock.wh += n
  const L = s.lots.filter(l => l.sku === k)
  if (L.length) {
    if (n > 0) (L.find(l => l.lot === lot) || L[0]).qty += n
    else { let left = -n; for (const l of [...L.filter(v => v.lot === lot), ...L.filter(v => v.lot !== lot)]) { const m = Math.min(left, l.qty); l.qty -= m; left -= m } }
  }
  s.card.unshift({ at: s.now, sku: k, doc, text, qty: n, left: x.stock.wh, by: who })
}
function raise(s: State, who: RoleId, type: ReqType, div: Req['div'], title: string, why: string, amount: number, data: any, lines: [string, string][]) {
  const q: Req = { id: id(s, 'RQ'), type, div, title, why, amount: Math.round(amount), by: who, at: s.now, steps: buildRoute(type, amount, who, s.control, data?.disc), status: 'waiting', version: 1, data, lines }
  s.reqs.unshift(q); log(s, who, `Raised ${q.id}: ${title}`, q.id)
  return q
}

/* What happens in the divisions once the last person has approved. */
function apply(s: State, q: Req) {
  const d = q.data
  if (q.type === 'site_material') {
    s.moves.unshift({ id: id(s, 'TR'), to: 'site', status: 'approved', at: s.now, reqId: q.id, boq: d.boq, place: d.place, lines: d.lines.map((l: any) => ({ sku: l.sku, qty: l.qty })) })
    s.boq.find(b => b.code === d.boq)!.committed += q.amount
  } else if (q.type === 'purchase_order') {
    const boxes = Math.max(1, Math.ceil(d.lines.reduce((n: number, l: any) => n + l.qty * sku(s, l.sku).vol, 0) / 60)) // containers
    const h = { id: id(s, 'SH'), supplier: d.supplier, from: d.from, stage: 0, eta: s.now + 75 * DAY, rate: 164, orderRate: 164, freight: 4800 * boxes, insurance: 200 * boxes, local: ([['Djibouti port and handling', 214000], ['Inland transport', 268000], ['Clearing agent', 65000], ['Bank fees', 88000], ['Unloading', 24000]] as [string, number][]).map(([n, v]) => [n, v * boxes] as [string, number]), lines: d.lines.map((l: any) => ({ ...l })), docs: ['Proforma invoice', 'Bank approval', 'Insurance certificate', 'Commercial invoice', 'Packing list', 'Bill of lading', 'Certificate of origin', 'Customs declaration'].map((x, i) => [x, i < 1] as [string, boolean]), estimate: 0, booked: 0 }
    h.estimate = Math.round(landed(s, h).total); s.ships.push(h)
  } else if (q.type === 'payment_cert') {
    const c = s.certs.find(x => x.id === d.cert)!; c.status = 'approved'; s.boq.find(b => b.code === c.boq)!.committed += c.gross
  } else if (q.type === 'variation') {
    s.boq.find(b => b.code === d.boq)!.variation += q.amount
  } else if (q.type === 'sale_discount') {
    const x = s.sales.find(v => v.id === d.sale)!; post(s, x)
  } else if (q.type === 'stock_adjust') {
    const k = sku(s, d.sku), v = goods(s); if (d.loc === 'wh') shelf(s, q.by, d.sku, Math.max(-k.stock.wh, d.qty), q.id, d.qty < 0 ? 'Written off' : 'Found in a count'); else k.stock[d.loc] = Math.max(0, k.stock[d.loc] + d.qty); const lost = v - goods(s); book(s, 'trading', q.id, 'Stock written off', [[5010, lost], [1200, -lost]])
  } else if (q.type === 'unit_price') {
    const u = s.units.find(x => x.id === d.unit)!; if (u.status === 'held') u.disc = d.disc
  } else if (q.type === 'unit_contract') {
    const u = s.units.find(x => x.id === d.unit)!; u.status = 'contracted'
  } else if (q.type === 'unit_refund') {
    const u = s.units.find(x => x.id === d.unit)!, had = unitPaid(u), to = u.buyer!; need(bal(s, 'construction', '1010') >= q.amount, 'Not enough money in the bank.')
    book(s, 'construction', q.id, `Home ${u.id} cancelled by ${to}`, [[2200, had], [4200, q.amount - had], [1010, -q.amount]]); if (q.amount) s.money.push({ at: s.now, div: 'construction', dir: 'out', amount: q.amount, text: `Paid back to ${to}, home ${u.id}`, ref: q.id }); invoice(s, 'construction', 'credit', to, `Home ${u.id} cancelled`, q.amount, 0, q.id)
    Object.assign(u, { status: 'available', buyer: undefined, source: undefined, until: undefined, disc: 0, pays: [] })
  } else if (q.type === 'gym_refund') {
    const m = s.members.find(x => x.id === d.member)!, kept = Math.min(-bal(s, 'fitness', '2210'), Math.round(m.end > s.now ? m.paid / 1.15 * Math.min(1, (m.end - s.now) / (m.span || PLANS[m.plan].days * DAY)) : 0)), v = splitVat(q.amount); m.end = s.now - 1000; m.paid = 0; m.span = undefined; m.frozen = undefined
    book(s, 'fitness', q.id, `Refund to ${m.name}`, [[2210, kept], [4100, v.net - kept], [2100, v.vat], [1010, -q.amount]])
    s.money.push({ at: s.now, div: 'fitness', dir: 'out', amount: q.amount, text: `Refund to ${m.name}`, ref: q.id })
  } else if (q.type === 'payroll') {
    s.payruns.find(p => p.id === d.run)!.status = 'approved'
  } else if (q.type === 'journal') {
    book(s, d.div, q.id, q.title, d.lines)
    for (const [a, n] of d.lines as [string, number][]) if (a === '1000' || a === '1010') s.money.push({ at: s.now, div: d.div, dir: n > 0 ? 'in' : 'out', amount: Math.abs(n), text: q.title, ref: q.id, cash: a === '1000' })
  } else if (q.type === 'asset_out') {
    const a = s.assets.find(x => x.id === d.asset)!, vat = Math.round(d.price * 0.15), total = d.price + vat
    book(s, a.div, q.id, d.price ? `${a.name} sold to ${d.to}` : `${a.name} taken off the list`, [[1010, total], [2100, -vat], [1510, a.worn], [1500, -a.cost], [4300, worth(a) - d.price]])
    if (total) { s.money.push({ at: s.now, div: a.div, dir: 'in', amount: total, text: `Sold ${a.name}`, ref: q.id }); invoice(s, a.div, 'invoice', d.to, a.name, total, vat, q.id) }
    a.status = 'out'; a.out = { at: s.now, price: d.price, to: d.to }
  }
}
function undo(s: State, q: Req) {
  if (q.type === 'sale_discount') s.sales.find(v => v.id === q.data.sale)!.status = 'cancelled'
  if (q.type === 'asset_out') s.assets.find(x => x.id === q.data.asset)!.status = 'use'
  if (q.type === 'payroll') s.payruns.find(p => p.id === q.data.run)!.status = 'stopped'
  if (q.type === 'payment_cert') { const c = s.certs.find(x => x.id === q.data.cert); if (c) s.certs = s.certs.filter(x => x !== c) }
}
function post(s: State, x: State['sales'][0]) {
  if (['Credit', 'Cheque'].includes(x.method)) trust(s, x.customer, x.total, x.id)
  for (const l of items(x)) need((sku(s, l.sku).stock[x.loc] || 0) >= l.qty, `${LOCS[x.loc]} no longer has ${l.qty} of ${sku(s, l.sku).name}.`)
  const v = goods(s); for (const l of items(x)) sku(s, l.sku).stock[x.loc] -= l.qty; const cost = v - goods(s); x.status = 'done'; x.at = s.now
  const c = s.customers.find(v => v.name === x.customer)
  book(s, 'trading', x.id, `Sale to ${x.customer}`, [[x.method === 'Cash' ? 1000 : x.method === 'Credit' || x.method === 'Cheque' ? 1100 : 1010, x.total], [4000, -x.net], [2100, x.net - x.total], [5000, cost], [1200, -cost]])
  invoice(s, 'trading', 'invoice', x.customer, saleText(s, x), x.total, x.total - x.net, x.id)
  if (x.method === 'Credit' || x.method === 'Cheque') c!.balance += x.total
  if (x.method === 'Credit') return
  if (x.method === 'Cheque') s.cheques.unshift({ id: id(s, 'CQ'), customer: x.customer, bank: 'To record', amount: x.total, due: s.now, status: 'held' })
  else s.money.push({ at: s.now, div: 'trading', dir: 'in', amount: x.total, text: `Sale ${x.id}`, ref: x.id, cash: x.method === 'Cash' })
}

/* A cheque is a debt until the bank has paid it, so it follows the same rules as credit. */
function trust(s: State, name: string, total: number, skip?: string) {
  const c = s.customers.find(x => x.name === name)!; need(c, 'Credit and cheques are only for registered customers.'); need(c.late <= 30, `${c.name} is ${c.late} days late. No new credit.`)
  const room = creditRoom(s, c, skip); need(total <= room, `This passes the credit limit. Room left: ${birr(Math.max(0, room))}.`)
}

function member(s: State, name: string, plan: string, total: number, method: string, ref: string) {
  const v = splitVat(total); book(s, 'fitness', ref, `${plan} plan, ${name}`, [[method === 'Cash' ? 1000 : 1010, total], [2210, -v.net], [2100, -v.vat]]); invoice(s, 'fitness', 'invoice', name, `${plan} plan`, total, v.vat, ref)
}

/* One company's books are open only to its own accountant and the central finance officer. */
const books = (who: RoleId, div: string | undefined) => need(div && keepsBooks(who, div), 'Only the accountant or finance head of this company can do this.')
/* Money leaves a company only through its own finance head. */
const pays = (who: RoleId, div: string | undefined) => { need(div && FIN[div], 'Choose a company.'); only(who, FIN[div!]) }
const filed = (s: State, who: RoleId, k: any, same = true) => {
  const f = s.filings.find(x => x.id === k)!; need(f, 'Not found.'); only(who, checker(f.kind, f.div)); need(!f.sent, 'This report was already sent.')
  if (same) need(markOf(report(s, f.kind, f.div, f.month)) === f.mark, 'A figure changed after the report was prepared. It has to be prepared again.'); return f
}
const words = (x: any, n: number, msg: string) => { const v = String(x ?? '').trim(); need(v.length >= n, msg); return v.slice(0, 120) }
function paper(s: State, r: any, self?: string) {
  need(r && ['trading', 'construction', 'fitness'].includes(r.div), 'Choose a company.'); need(['goods', 'service'].includes(r.kind), 'Choose goods or service.')
  const doc = String(r.doc || '').trim().slice(0, 30), party = String(r.party || '').trim().slice(0, 60), what = String(r.what || '').trim().slice(0, 80)
  need(doc, 'Every paper needs its number.'); need(party.length > 2, `Write the supplier of paper ${doc}.`); need(what.length > 2, `Write what paper ${doc} is for.`); posInt(r.net, `The amount of paper ${doc}`); need(r.net <= 50_000_000, 'That amount is too large.')
  need(r.tin === false || !r.tno || isTin(String(r.tno).trim()), 'A tax number has ten digits.')
  need(!s.papers.some(p => p.id !== self && p.doc.toLowerCase() === doc.toLowerCase() && p.party.toLowerCase() === party.toLowerCase()), `Paper ${doc} from ${party} was already typed in.`)
  return { div: r.div as Div, kind: r.kind as 'goods' | 'service', doc, party, what, tin: r.tin !== false, tno: r.tin !== false && r.tno ? String(r.tno).trim() : undefined, net: r.net as number, vat: r.vat ? Math.round(r.net * 0.15) : 0, wht: withheld(r.kind, r.net, r.tin !== false) }
}

export type Act = { t: string; [k: string]: any }

/* A website request is closed by the person who answered it, or by the proforma or membership that came out of it. */
function closeLead(s: State, who: RoleId, key: any, answer: string) {
  const l = s.leads.find(x => x.id === key)!; need(l, 'Not found.'); need(l.status === 'new', 'This request was already answered.'); only(who, ...LEAD[l.kind].desk)
  Object.assign(l, { status: 'done', by: who, done: s.now, answer }); log(s, who, `Answered ${l.id} from the website`, l.id)
}
const payLines = (rows: ReturnType<typeof payRow>[]) => { const t = paySum(rows); return { amount: t.gross + t.employer, lines: [['Paid to staff', birr(t.net)], ['Income tax', birr(t.tax)], ['Pension, staff 7%', birr(t.pension)], ['Pension, company 11%', birr(t.employer)]] as [string, string][] } }
const siteLines = (s: State, L: { sku: string; qty: number }[], boq: string, amt: number): [string, string][] => { const b = s.boq.find(x => x.code === boq)!; return [...L.map(l => [sku(s, l.sku).name, `${num(l.qty)} ${sku(s, l.sku).unit}`] as [string, string]), ['Budget line', b.name], ['Left in budget after this', birr(boqLeft(s, b) - amt)]] }
const poLines = (s: State, L: { sku: string; qty: number }[], amt: number): [string, string][] => [...L.map(l => [sku(s, l.sku).name, `${num(l.qty)} ${sku(s, l.sku).unit}`] as [string, string]), ['Goods at 164 birr per dollar', birr(amt)]]
/* A request that was sent back is really changed: new numbers, checked by the same rules, counted again. */
function mend(s: State, q: Req, f: any) {
  const d = q.data, goodsOf = () => { const L = f.lines; need(Array.isArray(L) && L.length > 0 && L.length <= 40 && new Set(L.map((l: any) => l?.sku)).size === L.length, 'Write each item once.'); return L.map((l: any) => { need(s.skus.some(k => k.id === l?.sku), 'Choose an item.'); posInt(l.qty, 'Quantity'); return { sku: l.sku as string, qty: l.qty as number } }) }
  if (q.type === 'payroll') { const p = s.payruns.find(x => x.id === d.run)!; p.rows = payStaff(s, p.month, p.id); p.status = 'waiting'; Object.assign(q, payLines(p.rows)); return }
  if (q.type === 'site_material' && f.lines) { const L = goodsOf(), amt = L.reduce((n: number, l: { sku: string; qty: number }) => n + l.qty * siteP(s, l.sku), 0), b = s.boq.find(x => x.code === d.boq)!; need(amt <= boqLeft(s, b), `${b.name} has ${br(boqLeft(s, b))} left in the budget. Ask for a change of work first.`); d.lines = L; q.amount = Math.round(amt); q.lines = siteLines(s, L, d.boq, amt); return }
  if (q.type === 'purchase_order' && f.lines) { const L = goodsOf(), amt = L.reduce((n: number, l: { sku: string; qty: number }) => n + l.qty * sku(s, l.sku).usd * 164, 0); d.lines = L; q.amount = Math.round(amt); q.lines = poLines(s, L, amt); return }
  if (f.disc !== undefined && (q.type === 'sale_discount' || q.type === 'unit_price')) {
    need(Number.isFinite(f.disc) && f.disc >= 0 && f.disc <= may(s.control, q.type === 'unit_price' ? 'md_construction' : 'ceo'), 'This discount is too high.')
    if (q.type === 'unit_price') { const u = s.units.find(x => x.id === d.unit)!; need(u.status === 'held', 'The hold has ended.'); d.disc = f.disc; q.amount = Math.round(u.price * f.disc / 100); q.title = `${f.disc}% off home ${u.id}`; q.lines = [['Listed price', birr(u.price)], ['Price after discount', birr(u.price * (1 - f.disc / 100))]]; return }
    const x = s.sales.find(v => v.id === d.sale)!, L = x.lines!, full = L.reduce((n: number, l: QLine) => n + l.qty * l.price, 0); x.disc = d.disc = f.disc; Object.assign(x, sum(L, f.disc)); q.amount = Math.round(full - x.net); q.title = `${f.disc}% discount on ${saleText(s, x)}`; q.lines = saleLines(s, x); return
  }
  if (f.qty !== undefined && q.type === 'stock_adjust') { posInt(f.qty, 'Quantity'); const k = sku(s, d.sku); need(available(s, 'wh', d.sku) >= f.qty || d.qty > 0, 'That is more than the free stock.'); d.qty = Math.sign(d.qty) * f.qty; q.amount = Math.round(k.cost * f.qty); q.lines = [[k.name, `${d.qty < 0 ? 'minus' : 'plus'} ${num(f.qty)} ${k.unit}`], ['Location', 'Main warehouse']]; return }
  if (f.amount === undefined) return
  need(['variation', 'payment_cert', 'gym_refund', 'unit_refund', 'journal'].includes(q.type), 'The amount of this request follows its papers.'); posInt(f.amount, 'Amount')
  if (q.type === 'gym_refund') { const m = s.members.find(x => x.id === d.member)!; need(f.amount <= unused(s, m), `The unused days are worth ${birr(unused(s, m))}.`) }
  if (q.type === 'unit_refund') { const u = s.units.find(x => x.id === d.unit)!; need(f.amount <= unitPaid(u) && f.amount >= unitPaid(u) - Math.round(netPrice(u) * KEEP_MAX / 100), `Between ${birr(Math.max(0, unitPaid(u) - Math.round(netPrice(u) * KEEP_MAX / 100)))} and ${birr(unitPaid(u))} goes back to the buyer.`); q.lines = homeLines(u, f.amount) }
  if (q.type === 'payment_cert') { const c = s.certs.find(x => x.id === d.cert)!, b = s.boq.find(x => x.code === c.boq)!, wait = s.certs.filter(x => x !== c && x.boq === c.boq && x.status === 'waiting').reduce((n, x) => n + x.gross, 0); need(f.amount + b.actual + b.committed + wait <= budget(b), `This passes the budget for ${b.name}. Ask for a change of work first.`); c.gross = f.amount; q.lines = certLines(f.amount) }
  if (q.type === 'journal') d.lines = d.lines.map(([a, n]: [string, number]) => [a, Math.sign(n) * f.amount])
  q.amount = f.amount
}
const saleLines = (s: State, x: State['sales'][0]): [string, string][] => [['Customer', x.customer], ...x.lines!.map(l => [sku(s, l.sku).name, `${num(l.qty)} ${sku(s, l.sku).unit}`] as [string, string]), ['Price after discount', birr(x.net)], ['Profit left over cost', birr(x.net - x.lines!.reduce((n, l) => n + l.qty * sku(s, l.sku).cost, 0))]]
const homeLines = (u: State['units'][0], back: number): [string, string][] => [['Buyer', u.buyer!], ['Paid so far', birr(unitPaid(u))], ['Goes back to the buyer', birr(back)], ['Kept by the company', birr(unitPaid(u) - back)]]
/* What the days that are left are worth, with VAT, as they were paid. */
export const unused = (s: State, m: State['members'][0]) => (m.end > s.now ? Math.floor(m.paid * Math.min(1, (m.end - (m.frozen ?? s.now)) / (m.span || PLANS[m.plan].days * DAY))) : 0)
/* The money of a buyer is real only now: the home, the books and the receipt all follow. */
function homePaid(s: State, who: RoleId, u: State['units'][0], amount: number, method: string, ref: string) {
  if (u.status === 'held') { const first = schedule(s, u)[0].amount; need(amount >= first, `The reservation needs at least ${birr(first)}.`) }
  u.pays.push({ at: s.now, amount, method, ref }); if (u.status === 'held') { u.status = 'reserved'; u.until = undefined }
  s.money.push({ at: s.now, div: 'construction', dir: 'in', amount, text: `Buyer payment, home ${u.id}`, ref }); book(s, 'construction', ref, `Buyer payment, home ${u.id}`, [[1010, amount], [2200, -amount]]); invoice(s, 'construction', 'receipt', u.buyer!, `Home ${u.id}, advance payment`, amount, 0, ref); log(s, who, `Confirmed ${birr(amount)} for home ${u.id}, ${ref}`, u.id)
}
/* One new item, from the form or from a file of Odoo or ERPNext. The price stays empty until the Managing Director sets it. */
function newItem(s: State, r: any) {
  const code = String(r?.id || '').trim().toUpperCase().slice(0, 16), name = words(r?.name, 3, `Write the name of item ${code || 'without a code'}.`), cat = words(r?.cat, 3, `Write the kind of ${name}.`), unit = words(r?.unit, 1, `Write the unit of ${name}.`)
  need(/^[A-Z0-9][A-Z0-9 ._/-]{1,15}$/.test(code), `The code of ${name} needs 2 to 16 letters or numbers.`); need(!s.skus.some(k => k.id.toUpperCase() === code), `Code ${code} is already used.`); need(!s.skus.some(k => k.name.toLowerCase() === name.toLowerCase()), `${name} is already on the list.`)
  const n = (v: any, hi: number, what: string) => { const x = v === '' || v === undefined || v === null ? 0 : Number(v); need(Number.isFinite(x) && x >= 0 && x <= hi, `${what} of ${name} is not right.`); return x }
  const min = n(r.min, 1e6, 'The safe level'); need(Number.isInteger(min), `The safe level of ${name} must be a whole number.`)
  s.skus.push({ id: code, name, cat, unit: unit.slice(0, 20), price: 0, cost: 0, vol: n(r.vol, 20, 'The volume') || 0.01, min, duty: 0.25, usd: n(r.usd, 1e5, 'The supplier price'), stock: { wh: 0, sr1: 0, sr2: 0, sr3: 0, sr4: 0, sr5: 0 }, bin: String(r.bin || '').trim().slice(0, 12).toUpperCase() || undefined, box: n(r.box, 1e5, 'The box') || 1, kg: n(r.kg, 5000, 'The weight') }); s.counted[code] = s.now
  return code
}
function newPrice(s: State, r: any) { const k = s.skus.find(x => x.id === r?.sku)!; need(k, `Item ${String(r?.sku ?? '').slice(0, 20)} is not on the list.`); posInt(r.price, `The price of ${k.name}`); need(r.price <= 10_000_000, 'That amount is too large.'); need(r.price >= k.cost, `${k.name} costs us ${birr(k.cost)}. The price cannot be lower.`); const was = k.price; k.price = r.price; return was }
function newCustomer(s: State, r: any) {
  const name = words(r?.name, 3, 'Write the name of the customer.').slice(0, 80), phone = String(r.phone || '').replace(/\s/g, '').replace(/^\+251/, '0'), tin = String(r.tin || '').trim(); need(!phone || /^0[79]\d{8}$/.test(phone), `The phone number of ${name} needs ten digits.`); need(!tin || /^\d{10}$/.test(tin), `The tax number of ${name} has ten digits.`)
  need(!s.customers.some(c => c.name.toLowerCase() === name.toLowerCase()), `${name} is already registered.`); need(!phone || !s.customers.some(c => c.phone === phone), `The phone number of ${name} is already registered.`); s.customers.push({ id: id(s, 'K').replace(' ', ''), name, limit: 0, balance: 0, late: 0, phone: phone || undefined, tin: tin || undefined, group: 'Retail' }); return name
}
const many = (a: any, n = 300) => { need(Array.isArray(a.rows) && a.rows.length > 0 && a.rows.length <= n, `Between 1 and ${n} lines can be read at once.`); return a.rows as any[] }
const H: Record<string, (s: State, who: RoleId, a: any) => void> = {
  /* ---------- What the managers decide ---------- */
  discSet(s, who, a) {
    const id = a.role as RoleId; need(id === 'ceo' ? who === 'ceo' : below(who).includes(id), 'Only a manager above this person can set the range.'); const top = id === 'ceo' ? DISC_TOP : may(s.control, chain(id)[0])
    need(Number.isFinite(a.max) && a.max >= 0 && Number.isInteger(a.max * 2), 'Write a discount in steps of a half percent.'); need(a.max <= top, `The range ends at ${top}%, the range of the person above.`)
    const was = may(s.control, id); s.control.disc[id] = a.max; log(s, who, `Set the discount range of ${role(id).title} from ${was}% to ${a.max}%`, 'Rules')
    for (const x of below(id)) if (may(s.control, x) > a.max) { s.control.disc[x] = a.max; log(s, who, `The range of ${role(x).title} is now ${a.max}% as well`, 'Rules') }
  },
  goalSet(s, who, a) { const g = GOALS.find(x => x.key === a.key)!; need(g, 'Choose a target.'); need(setsGoal(who, g), `Only the ${role(g.by).title} or a manager above can set this target.`); need(Number.isInteger(a.value) && a.value > 0 && a.value <= g.max, `Write a whole number between 1 and ${num(g.max)}.`); const was = s.control.goals[g.key]; s.control.goals[g.key] = a.value; log(s, who, `Set the target ${g.name} from ${num(was)} to ${num(a.value)}`, 'Rules') },
  pageSet(s, who, a) {
    const id = a.role as RoleId, p = a.page; need(id && setsAccess(who, id), 'Only the head of the company or the Chief Executive Officer can change this.'); need(offer(id).includes(p) , 'This page cannot be given or taken.'); need(!fixedPage(id, p), 'This is the main page of the job. It stays.')
    const own = role(id).pages.includes(p), c = s.control, less = (l?: string[]) => (l || []).filter(x => x !== p)
    if (own) c.cut[id] = a.on ? less(c.cut[id]) : [...less(c.cut[id]), p]; else c.add[id] = a.on ? [...less(c.add[id]), p] : less(c.add[id])
    log(s, who, `${a.on ? 'Opened' : 'Closed'} ${PAGE_NAME[p]} for the ${role(id).title}`, 'Rules')
  },
  overSet(s, who, a) {
    only(who, 'ceo'); const L = typeof a.type === 'string' && Object.keys(LIMITS).includes(a.type) ? LIMITS[a.type as ReqType] : undefined, i = L?.findIndex(x => x.role === a.role) ?? -1; if (!L || i < 0 || !L[i].over) throw new RuleError('Choose a limit.'); posInt(a.over, 'The amount'); need(a.over <= 1_000_000_000, 'That amount is too large.')
    const at = (x?: typeof L[0]) => (x?.over ? overOf(s.control, a.type, x.role, x.over) : 0), before = at(L[i - 1]), after = at(L[i + 1]); need(a.over > before, `It must be above ${birr(before)}, the limit before it.`); need(!after || a.over < after, `It must be below ${birr(after)}, the limit after it.`)
    const was = at(L[i]); s.control.over[`${a.type}:${a.role}`] = a.over; log(s, who, `${REQ_NAME[a.type as ReqType]}: the ${role(a.role).title} agrees above ${birr(a.over)}, before ${birr(was)}`, 'Rules')
  },
  leadDone(s, who, a) { closeLead(s, who, a.id, words(a.answer, 4, 'Write what you agreed.')) },
  /* ---------- Approvals ---------- */
  decide(s, who, a) {
    const q = s.reqs.find(x => x.id === a.id)!; need(q, 'This request was not found.')
    const c = current(q); need(c, 'This request is already finished.')
    need(canDecide(s, q, who), who === q.by ? 'You raised this request, so someone else must decide.' : `This is waiting for the ${role(c!.role).title}.`)
    if (a.how === 'approve') {
      if (c!.kind === 'sign') { need(a.sig, 'Please sign before you approve.'); const k = s.keys.find(x => x.serial === a.cert?.serial); need(k && k.role === who && k.status === 'valid' && k.to > s.now && a.cert.value, 'Your signing certificate is missing or has ended.') }
      Object.assign(c!, { status: 'done', by: who, at: s.now, note: a.note || '', sig: a.sig, cert: a.cert, print: fingerprint(q) })
      if (!current(q)) { q.status = 'approved'; apply(s, q) }
      log(s, who, `${c!.kind === 'check' ? 'Checked' : c!.kind === 'sign' ? 'Signed' : 'Approved'} ${q.id}: ${q.title}`, q.id)
    } else {
      need((a.note || '').trim().length > 2, 'Please write the reason, so the person knows what to change.')
      Object.assign(c!, { status: a.how === 'return' ? 'returned' : 'rejected', by: who, at: s.now, note: a.note.trim() })
      q.status = a.how === 'return' ? 'returned' : 'rejected'
      if (a.how !== 'return') undo(s, q); else if (q.type === 'payroll') s.payruns.find(p => p.id === q.data.run)!.status = 'returned'
      log(s, who, `${a.how === 'return' ? 'Sent back' : 'Rejected'} ${q.id}: ${a.note.trim()}`, q.id)
    }
  },
  resubmit(s, who, a) {
    const q = s.reqs.find(x => x.id === a.id)!; need(q?.status === 'returned', 'Only a request that was sent back can be sent again.'); need(q.by === who, 'Only the person who raised it can send it again.')
    need((a.why || '').trim().length > 2, 'Please say what you changed.')
    mend(s, q, a.fix || {})
    q.why = a.why.trim(); q.version++; q.status = 'waiting'; q.steps = buildRoute(q.type, q.amount, q.by, s.control, q.data?.disc)
    log(s, who, `Sent ${q.id} again as version ${q.version}`, q.id)
    if (q.data?.disc !== undefined && q.data.disc <= may(s.control, q.by)) { q.status = 'approved'; q.steps = []; apply(s, q); log(s, who, `${q.id} is now inside the own range`, q.id) }
  },
  withdraw(s, who, a) {
    const q = s.reqs.find(x => x.id === a.id)!; need(q, 'This request was not found.'); need(q.by === who, 'Only the person who raised it can take it back.'); need(q.status === 'returned' || (q.status === 'waiting' && !q.steps.some(x => x.status === 'done')), 'Somebody already agreed to this request.')
    q.status = 'rejected'; q.gone = true; undo(s, q); log(s, who, `Took back ${q.id}: ${q.title}`, q.id)
  },
  standin(s, who, a) {
    need(['ceo', 'cfo', 'coo', 'md_trading', 'md_construction', 'md_fitness'].includes(who), 'Only managers can name a stand in.')
    if (a.to) { need(a.to !== who, 'Choose another person.'); s.standin[who] = a.to; log(s, who, `Named the ${role(a.to).title} as stand in`, 'Access') }
    else { delete s.standin[who]; log(s, who, 'Ended the stand in', 'Access') }
  },
  /* ---------- Instructions ---------- */
  taskNew(s, who, a) {
    need(['ceo', 'cfo', 'coo', 'md_trading', 'md_construction', 'md_fitness'].includes(who), 'Only managers can send instructions.')
    need((a.title || '').trim().length > 3, 'Write what should be done.'); need(a.to && a.to !== who, 'Choose who should do it.'); need(a.due >= s.now - DAY, 'The date is in the past.')
    const k = id(s, 'IN'); s.tasks.unshift({ id: k, from: who, to: a.to, title: a.title.trim(), text: (a.text || '').trim(), due: a.due, at: s.now, status: 'sent' }); log(s, who, `Sent ${k} to the ${role(a.to).title}`, k)
  },
  taskMove(s, who, a) {
    const k = s.tasks.find(x => x.id === a.id)!; need(k, 'Not found.')
    if (k.status === 'sent') { need(who === k.to, 'Only the person it was sent to can accept it.'); k.status = 'accepted' }
    else if (k.status === 'accepted') { need(who === k.to, 'Only the person doing it can report it.'); need((a.proof || '').trim().length > 3, 'Write what was done.'); k.proof = a.proof.trim(); k.status = 'done' }
    else if (k.status === 'done') { need(who === k.from, 'Only the sender can close it.'); k.status = 'closed' }
    else need(false, 'This one is closed.')
    log(s, who, `${k.id} is now ${k.status}`, k.id)
  },
  /* ---------- Trading ---------- */
  shipDoc(s, who, a) { only(who, 'importer'); const h = s.ships.find(x => x.id === a.id)!; const d = h.docs[a.i]; need(d && h.stage < 7, 'The papers are locked once the goods arrive.'); need(!d[1], 'This paper is already recorded.'); d[1] = true; log(s, who, `${d[0]} added to ${h.id}`, h.id) },
  shipMove(s, who, a) {
    only(who, 'importer'); const h = s.ships.find(x => x.id === a.id)!; need(h.stage < 7, 'The warehouse must count this shipment next.')
    const must = h.stage >= 5 ? 8 : h.stage >= 1 ? 7 : 2
    const miss = h.docs.slice(0, must).filter((d, i) => !d[1] && (h.stage >= 4 || i < 2 || h.stage >= 2)).map(d => d[0])
    need(!miss.length, `Missing papers: ${miss.join(', ')}.`); need(!h.ask, 'The finance head must pay first.')
    if (h.stage === 0 || h.stage === 5) { h.ask = s.now; log(s, who, `Asked for the ${h.stage ? 'customs' : 'supplier'} payment of ${h.id}`, h.id); return }
    h.stage++; log(s, who, `${h.id} moved to: ${STAGES[h.stage]}`, h.id)
  },
  shipPaid(s, who, a) {
    only(who, 'fin_trading'); const h = s.ships.find(x => x.id === a.id)!; need(h?.ask && (h.stage === 0 || h.stage === 5), 'No payment was asked for this shipment.')
    { const p = shipPay(s, h, h.stage === 5); need(cashOf(s, 'trading') >= p.total, `Trading has ${birr(cashOf(s, 'trading'))} and needs ${birr(p.total)} for this step.`); need(a.total === undefined || a.total === p.total, 'The amount has changed. Look again.'); h.booked += p.stock; book(s, 'trading', h.id, h.stage ? 'Customs and local costs' : 'Supplier, freight and insurance', [[1210, p.stock], [1600, p.vat], [1610, p.wht], [1010, -p.total]]); s.money.push({ at: s.now, div: 'trading', dir: 'out', amount: p.total, text: `${h.id}, ${h.stage ? 'customs and local costs' : 'supplier payment'}`, ref: h.id }) ; log(s, who, `Paid ${birr(p.total)} for ${h.id}`, h.id) }
    h.ask = undefined; h.stage++
  },
  shipNo(s, who, a) { only(who, 'fin_trading'); const h = s.ships.find(x => x.id === a.id)!; need(h?.ask, 'No payment was asked for this shipment.'); const why = words(a.why, 4, 'Write why.'); h.ask = undefined; const n = id(s, 'IN'); s.tasks.unshift({ id: n, from: who, to: 'importer', title: `Payment of ${h.id} was sent back`, text: why, due: s.now + 2 * DAY, at: s.now, status: 'sent' }); log(s, who, `Sent back the payment of ${h.id}: ${why}`, h.id) },
  shipCount(s, who, a) {
    only(who, 'store'); const h = s.ships.find(x => x.id === a.id)!; need(h && h.stage === 7, 'This shipment is not at the warehouse.')
    h.lines.forEach((l, i) => { const g = a.good[i], b = a.broken[i]; need(Number.isInteger(g) && Number.isInteger(b) && g >= 0 && b >= 0, 'Counts must be whole numbers.'); need(g + b <= l.qty, `${sku(s, l.sku).name}: good and broken add up to more than was ordered.`); need(g > 0, `${sku(s, l.sku).name}: enter the good quantity.`); l.good = g; l.broken = b })
    const v = goods(s)
    for (const x of landed(s, h).rows) {
      const k = x.k, have = Object.values(k.stock).reduce((p, c) => p + c, 0), g = x.l.good!
      k.cost = Math.round((have * k.cost + x.cost) / (have + g)); const lot = k.cat === 'Tiles' ? `${h.id} ${k.id}` : undefined; if (lot) s.lots.push({ sku: k.id, lot, shade: '', cal: '', bin: '', qty: 0 }); shelf(s, who, k.id, g, h.id, `From ${h.supplier}`, lot)
    }
    const up = goods(s) - v; book(s, 'trading', h.id, 'Shipment counted into stock', [[1200, up], [1210, -h.booked], [5010, h.booked - up]]); h.booked = 0
    h.stage = 8; log(s, who, `Counted ${h.id} into stock`, h.id)
  },
  poNew(s, who, a) {
    only(who, 'importer'); need(a.lines.length, 'Add at least one item.'); a.lines.forEach((l: any) => { posInt(l.qty, 'Quantity'); need(sku(s, l.sku).usd > 0, `Write the supplier price of ${sku(s, l.sku).name} first.`) })
    const amt = a.lines.reduce((n: number, l: any) => n + l.qty * sku(s, l.sku).usd * 164, 0)
    raise(s, who, 'purchase_order', 'trading', `Import order, ${sku(s, a.lines[0].sku).name}${a.lines.length > 1 ? ' and more' : ''}`, a.why || 'Stock is getting low.', amt, { supplier: a.supplier, from: a.from, lines: a.lines }, poLines(s, a.lines, amt))
  },
  moveNew(s, who, a) {
    only(who, 'seller', 'showroom', 'store'); need(SHOWROOMS.includes(a.to), 'Choose a showroom.'); if (who !== 'store') need(a.to === locOf(who), 'You can only ask for your own showroom.')
    const L: { sku: string; qty: number }[] = a.lines ?? [{ sku: a.sku, qty: a.qty }]; need(Array.isArray(L) && L.length > 0 && L.length <= 30 && new Set(L.map(l => l?.sku)).size === L.length, 'Choose each item once.')
    for (const l of L) { need(s.skus.some(x => x.id === l.sku), 'Choose an item.'); posInt(l.qty, 'Quantity'); need(available(s, 'wh', l.sku) >= l.qty, `The warehouse has ${num(available(s, 'wh', l.sku))} free of ${sku(s, l.sku).name}.`) }
    const k = id(s, 'TR'); s.moves.unshift({ id: k, to: a.to, status: 'approved', at: s.now, lines: L.map(l => ({ sku: l.sku, qty: l.qty })) }); log(s, who, `Asked for ${k} to ${LOCS[a.to]}`, k)
  },
  moveSend(s, who, a) {
    only(who, 'store'); const m = s.moves.find(x => x.id === a.id)!; need(m?.status === 'approved', 'This transfer was already sent.')
    for (const l of m.lines) need(sku(s, l.sku).stock.wh - picked(s, l.sku) >= l.qty, `Not enough ${sku(s, l.sku).name}: ${num(l.qty)} needed, ${num(sku(s, l.sku).stock.wh)} in the warehouse. Count the arrived shipment first.`)
    for (const l of m.lines) shelf(s, who, l.sku, -l.qty, m.id, m.to === 'site' ? `To the site, ${m.place}` : `To ${LOCS[m.to]}`)
    m.status = 'dispatched'; m.sentAt = s.now; log(s, who, `Sent ${m.id} to ${m.to === 'site' ? 'the site' : LOCS[m.to]}`, m.id)
  },
  moveGet(s, who, a) {
    const m = s.moves.find(x => x.id === a.id)!; need(m?.status === 'dispatched', 'This transfer is not on the way.')
    if (m.to === 'site') only(who, 'engineer', 'site_store'); else { only(who, 'seller', 'showroom'); need(m.to === locOf(who), 'Only that showroom can confirm it.') }
    m.lines.forEach((l, i) => { const b = a.broken[i]; need(Number.isInteger(b) && b >= 0 && b <= l.qty, 'Check the broken count.'); l.broken = b; l.got = l.qty - b })
    const v = goods(s), lost = m.lines.reduce((n, l) => n + l.broken! * sku(s, l.sku).cost, 0), good = m.lines.reduce((n, l) => n + l.got! * sku(s, l.sku).cost, 0)
    if (m.to === 'site') {
      const sold = m.lines.reduce((n, l) => n + l.qty * siteP(s, l.sku), 0), bought = m.lines.reduce((n, l) => n + l.got! * siteP(s, l.sku), 0)
      s.interco.unshift({ id: id(s, 'IC'), move: m.id, at: s.now, sold, bought, credit: 0, paid: 0, cost: good })
      book(s, 'trading', m.id, 'Goods supplied to the site', [[1400, sold], [4010, -sold]]); book(s, 'construction', m.id, `Materials for ${m.place}`, [[1300, bought], [2400, -bought]])
      const b = s.boq.find(x => x.code === m.boq)!; b.actual += bought; b.onsite += bought
      for (const l of m.lines) s.site[l.sku] = (s.site[l.sku] || 0) + l.got!
      const q = s.reqs.find(x => x.id === m.reqId); if (q) b.committed = Math.max(0, b.committed - q.amount)
    } else for (const l of m.lines) sku(s, l.sku).stock[m.to] = (sku(s, l.sku).stock[m.to] || 0) + l.got!
    m.status = 'received'; m.gotAt = s.now; const down = v - goods(s); book(s, 'trading', m.id, 'Goods left our stock', [[5010, lost], [5000, down - lost], [1200, -down]]); const br0 = m.lines.reduce((n, l) => n + l.broken!, 0); log(s, who, `Confirmed ${m.id}${br0 ? `, ${br0} broken` : ''}`, m.id)
  },
  icCredit(s, who, a) { only(who, 'finance'); const x = s.interco.find(v => v.id === a.id)!; need(x && x.sold - x.credit !== x.bought, 'Both sides already agree.'); x.credit = x.sold - x.bought; book(s, 'trading', x.id, `Credit note on ${x.move}`, [[4010, x.credit], [1400, -x.credit]]); log(s, who, `Credit note of ${birr(x.credit)} on ${x.move}, both books agree`, x.id) },
  icPay(s, who) {
    only(who, 'finance'); need(!s.interco.some(x => x.sold - x.credit !== x.bought), 'Settle the difference first.'); const n = icBalance(s); need(n > 0, 'Nothing is owed.'); need(cashOf(s, 'construction') >= n, 'Construction does not have enough money.')
    for (const x of s.interco) x.paid = x.bought
    const r = id(s, 'IP'); book(s, 'construction', r, 'Paid to Trading', [[2400, n], [1010, -n]]); book(s, 'trading', r, 'Received from Construction', [[1010, n], [1400, -n]])
    s.money.push({ at: s.now, div: 'construction', dir: 'out', amount: n, text: 'Paid to Trading', ref: r, own: true }, { at: s.now, div: 'trading', dir: 'in', amount: n, text: 'Received from Construction', ref: r, own: true }); log(s, who, `Construction paid Trading ${birr(n)}`, r)
  },
  saleNew(s, who, a) {
    only(who, 'seller'); const loc = locOf(who), L: { sku: string; qty: number }[] = a.lines ?? [{ sku: a.sku, qty: a.qty }]; need(Array.isArray(L) && L.length > 0 && L.length <= 40 && new Set(L.map(l => l?.sku)).size === L.length, 'Write each item once.')
    const customer = String(a.customer || '').trim().slice(0, 80) || 'Walk in', lines: QLine[] = L.map(l => { const k = s.skus.find(x => x.id === l?.sku)!; need(k, 'Choose an item.'); posInt(l.qty, 'Quantity'); need(k.price > 0, `${k.name} has no price yet.`); need(available(s, loc, l.sku) >= l.qty, `${LOCS[loc]} has ${num(available(s, loc, l.sku))} free of ${k.name}. Ask the warehouse for a transfer.`); return { sku: l.sku, qty: l.qty, price: priceFor(s, customer, l.sku) } })
    need(Number.isFinite(a.disc) && a.disc >= 0 && a.disc <= may(s.control, 'ceo'), `The discount must be between 0 and ${may(s.control, 'ceo')}%.`)
    if (a.method === 'Cash') need(!closedToday(s, loc), 'The cash is closed for today.')
    const { net, total } = sum(lines, a.disc)
    need(['Cash', 'Telebirr', 'Bank transfer', 'Cheque', 'Credit'].includes(a.method), 'Choose how it was paid.')
    if (['Credit', 'Cheque'].includes(a.method)) trust(s, customer, total)
    const x = { id: id(s, 'S'), loc, at: s.now, customer, sku: lines[0].sku, qty: lines[0].qty, lines, disc: a.disc, net, total, method: a.method, status: 'waiting' as const }
    s.sales.unshift(x)
    if (a.disc > may(s.control, who)) raise(s, who, 'sale_discount', 'trading', `${a.disc}% discount on ${saleText(s, x)}`, a.why || 'The customer is buying in quantity.', lines.reduce((n, l) => n + l.qty * l.price, 0) - net, { sale: x.id, disc: a.disc }, saleLines(s, x))
    else { post(s, x); log(s, who, `Sold ${saleText(s, x)}, ${x.id}`, x.id) }
  },
  cashClose(s, who, a) {
    only(who, 'cashier', 'seller', 'cashier_construction', 'cashier_fitness'); const loc = TILL[who]!; need(!closedToday(s, loc), 'Today is already closed.'); need(Number.isFinite(a.counted) && a.counted >= 0, 'Enter the counted cash.')
    const e = expectedCash(s, loc); if (a.counted !== e) need((a.reason || '').trim().length > 3, `The system expects ${birr(e)}. Explain the difference.`)
    s.closes.unshift({ loc, day: s.day, expected: e, counted: a.counted, reason: (a.reason || '').trim(), by: who }); log(s, who, `Closed ${TILLS[loc].name} cash at ${birr(a.counted)}`, 'Cash')
  },
  cheque(s, who, a) {
    if (a.to === 'deposited') only(who, 'collector', 'fin_trading'); else only(who, 'fin_trading'); const c = s.cheques.find(x => x.id === a.id)!; const cu = s.customers.find(x => x.name === c.customer)
    if (a.to === 'deposited') { need(c.status === 'held', 'Already deposited.'); need(c.due <= s.now + HOUR, 'This cheque is dated for a later day.'); c.status = 'deposited' }
    else { need(c.status === 'deposited', 'Deposit it first.'); need(['cleared', 'bounced'].includes(a.to), 'Unknown step.'); c.status = a.to; if (a.to === 'cleared') { const n = Math.min(cu!.balance, c.amount); cu!.balance -= n; book(s, 'trading', c.id, `Cheque from ${c.customer}`, [[1010, c.amount], [1100, -n], [4000, n - c.amount]]); s.money.push({ at: s.now, div: 'trading', dir: 'in', amount: c.amount, text: `${c.id} cleared`, ref: c.id }) } else if (cu) cu.late = Math.max(cu.late, 1) }
    log(s, who, `${c.id} is ${c.status}`, c.id)
  },
  adjust(s, who, a) {
    only(who, 'store'); posInt(a.qty, 'Quantity'); const k = sku(s, a.sku); need(available(s, 'wh', a.sku) >= a.qty, 'That is more than the free stock.'); need((a.why || '').trim().length > 3, 'Say what happened.')
    raise(s, who, 'stock_adjust', 'trading', `Write off ${k.name}`, a.why.trim(), k.cost * a.qty, { sku: a.sku, loc: 'wh', qty: -a.qty }, [[k.name, `minus ${num(a.qty)} ${k.unit}`], ['Location', 'Main warehouse']])
  },
  /* ---------- Construction ---------- */
  siteAsk(s, who, a) {
    only(who, 'engineer'); need(a.lines.length, 'Add at least one item.'); a.lines.forEach((l: any) => posInt(l.qty, 'Quantity')); need((a.place || '').trim(), 'Say which floor.')
    const b = s.boq.find(x => x.code === a.boq)!, amt = a.lines.reduce((n: number, l: any) => n + l.qty * siteP(s, l.sku), 0), left = boqLeft(s, b)
    need(amt <= left, `${b.name} has ${br(left)} left in the budget. Ask for a change of work first.`)
    raise(s, who, 'site_material', 'construction', `Materials for ${a.place.trim()}`, a.why || 'Needed for the next work.', amt, { boq: a.boq, place: a.place.trim(), lines: a.lines }, siteLines(s, a.lines, a.boq, amt))
  },
  report(s, who, a) {
    only(who, 'engineer'); posInt(a.workers, 'Workers'); need((a.text || '').trim().length > 5, 'Write what was done today.'); const b = s.boq.find(x => x.code === a.boq)!
    need(a.add >= 0 && a.add <= 5, 'One day can add at most 5%.'); need(b.done + a.add <= 100, 'This would pass 100%.')
    const k = id(s, 'DR'); s.reports.unshift({ id: k, at: s.now, boq: a.boq, add: a.add, workers: a.workers, text: a.text.trim(), status: 'submitted' }); log(s, who, `Sent daily report ${k}`, k)
  },
  verify(s, who, a) { only(who, 'pm'); const d = s.reports.find(x => x.id === a.id)!; need(d?.status === 'submitted', 'Already verified.'); const b = s.boq.find(x => x.code === d.boq)!; b.done = Math.min(100, +(b.done + d.add).toFixed(2)); b.onsite = Math.max(0, b.onsite - budget(b) * d.add / 100); d.status = 'verified'; log(s, who, `Verified daily report ${d.id}`, d.id) },
  certNew(s, who, a) {
    only(who, 'qs'); need(Number.isInteger(a.gross) && a.gross > 0, 'Enter the measured amount.'); need((a.contractor || '').trim(), 'Name the contractor.'); const b = s.boq.find(x => x.code === a.boq)!
    const waiting = s.certs.filter(c => c.boq === a.boq && c.status === 'waiting').reduce((n, c) => n + c.gross, 0)
    need(a.gross + b.actual + b.committed + waiting <= budget(b), `This passes the budget for ${b.name}. Ask for a change of work first.`)
    const k = id(s, 'IPC'); const q = raise(s, who, 'payment_cert', 'construction', `${a.contractor.trim()}, ${k}`, a.why || 'Measured on site and agreed.', a.gross, { cert: k }, certLines(a.gross))
    s.certs.unshift({ id: k, contractor: a.contractor.trim(), boq: a.boq, gross: a.gross, status: 'waiting', reqId: q.id, at: s.now })
  },
  changeAsk(s, who, a) {
    only(who, 'pm'); const b = s.boq.find(x => x.code === a.boq)!; need(b, 'Choose a budget line.'); posInt(a.amount, 'Amount'); need(a.amount <= 500_000_000, 'That amount is too large.'); const what = words(a.what, 4, 'Write what changes.'), why = words(a.why, 6, 'Write why the work changes.'); need(!s.reqs.some(q => q.type === 'variation' && q.status === 'waiting' && q.data.boq === b.code), 'A change for this budget line is already being decided.')
    raise(s, who, 'variation', 'construction', what, why, a.amount, { boq: b.code }, [['Added to budget line', b.name], ['Budget now', birr(budget(b))], ['Budget after this', birr(budget(b) + a.amount)]])
  },
  certPay(s, who, a) {
    only(who, 'fin_construction'); const c = s.certs.find(x => x.id === a.id)!; need(c?.status === 'approved', 'This certificate is not approved yet.')
    c.status = 'paid'; const b = s.boq.find(x => x.code === c.boq)!; b.actual += c.gross; const p = certPay(c.gross), net = p.net; need(cashOf(s, 'construction') >= net, 'Construction does not have enough money.'); book(s, 'construction', c.id, c.contractor, [[1300, p.gross], [2300, -p.held], [1310, -p.advance], [2120, -p.tax], [1010, -net]]); b.committed = Math.max(0, b.committed - c.gross)
    s.money.push({ at: s.now, div: 'construction', dir: 'out', amount: net, text: `${c.contractor}, ${c.id}`, ref: c.id }); log(s, who, `Paid ${c.id}, ${birr(net)}`, c.id)
  },
  /* ---------- Apartments ---------- */
  hold(s, who, a) {
    only(who, 'agent'); const u = s.units.find(x => x.id === a.id)!; need(u.status === 'available', `Home ${u.id} is already ${u.status}. It cannot be promised twice.`); need((a.buyer || '').trim().length > 3, 'Write the full name of the buyer.')
    Object.assign(u, { status: 'held', buyer: a.buyer.trim(), source: a.source, until: s.now + 48 * HOUR, disc: 0, pays: [] }); log(s, who, `Held home ${u.id} for 48 hours`, u.id)
    const most = may(s.control, 'md_construction'), d = a.disc ?? 0; need(Number.isFinite(d) && d >= 0 && d <= most, `The largest request is ${most}%.`)
    if (d > 0 && d <= may(s.control, who) && u.price * d / 100 <= overOf(s.control, 'unit_price', 'cfo', 300_000)) { u.disc = d; log(s, who, `Gave ${d}% on home ${u.id}`, u.id) }
    else if (d > 0) { raise(s, who, 'unit_price', 'construction', `${a.disc}% off home ${u.id}`, a.why || 'Asked by the buyer.', u.price * a.disc / 100, { unit: u.id, disc: a.disc }, [['Listed price', birr(u.price)], ['Price after discount', birr(u.price * (1 - a.disc / 100))]]) }
  },
  release(s, who, a) {
    only(who, 'agent', 'sales_head', 'md_construction'); const u = s.units.find(x => x.id === a.id)!; need(u.status === 'held', 'Only a hold can be released here. A paid home is cancelled with a refund.'); need(!s.receipts.some(r => r.unit === u.id && r.status === 'sent'), 'A payment for this home is still being looked for.')
    for (const q of s.reqs) if (q.status === 'waiting' && q.data.unit === u.id) { q.status = 'rejected'; const c = q.steps.find(x => x.status === 'waiting'); if (c) Object.assign(c, { status: 'rejected', by: who, at: s.now, note: 'The hold was released.' }) }
    Object.assign(u, { status: 'available', buyer: undefined, source: undefined, until: undefined, disc: 0 }); log(s, who, `Released home ${u.id}`, u.id)
  },
  unitPay(s, who, a) {
    only(who, 'agent', 'fin_construction'); const u = s.units.find(x => x.id === a.id)!; need(u.status !== 'available', 'Hold the home first.'); need(PAY_METHODS.includes(a.method), 'Apartment payments must go through a bank or a legal electronic payment. Cash is not allowed.')
    const ref = (a.ref || '').trim().toUpperCase(); need(ref.length >= 5, 'Enter the bank reference.'); need(!s.units.some(x => x.pays.some(p => p.ref.toUpperCase() === ref)), `Reference ${ref} was already used for another payment.`)
    need(!s.receipts.some(r => r.ref === ref && r.status === 'sent' && (who === 'agent' || r.unit !== u.id)), `Reference ${ref} is already with the finance head.`)
    const on = s.receipts.filter(r => r.unit === u.id && r.status === 'sent'); posInt(a.amount, 'Amount'); need(unitPaid(u) + a.amount + (who === 'agent' ? on.reduce((n, r) => n + r.amount, 0) : 0) <= netPrice(u), 'This is more than the price that is left.')
    need(!s.reqs.some(q => q.status === 'waiting' && q.type === 'unit_price' && q.data.unit === u.id), 'The price is still waiting for approval.'); need(!s.reqs.some(q => ['waiting', 'returned'].includes(q.status) && q.type === 'unit_refund' && q.data.unit === u.id), 'This home is being cancelled.')
    if (u.status === 'held') { const first = schedule(s, u)[0].amount; need(a.amount >= first, `The reservation needs at least ${birr(first)}.`) }
    if (who === 'agent') { const k = id(s, 'HP'); s.receipts.unshift({ id: k, unit: u.id, at: s.now, amount: a.amount, method: a.method, ref, by: who, status: 'sent' }); log(s, who, `Wrote down ${birr(a.amount)} for home ${u.id}, ${ref}`, u.id); return }
    homePaid(s, who, u, a.amount, a.method, ref); const r = on.find(x => x.ref === ref) || on.find(x => x.amount === a.amount); if (r) r.status = 'seen'
  },
  unitSeen(s, who, a) {
    only(who, 'fin_construction'); const r = s.receipts.find(x => x.id === a.id)!; need(r?.status === 'sent', 'This payment was already handled.'); const u = s.units.find(x => x.id === r.unit)!
    if (!a.yes) { r.why = words(a.why, 4, 'Write why.'); r.status = 'no'; if (u.status === 'held') u.until = Math.max(u.until || 0, s.now + 24 * HOUR); log(s, who, `Did not find ${r.ref} for home ${u.id}: ${r.why}`, u.id); return }
    need(unitPaid(u) + r.amount <= netPrice(u), 'This is more than the price that is left.'); homePaid(s, who, u, r.amount, r.method, r.ref); r.status = 'seen'
  },
  unitBack(s, who, a) {
    only(who, 'agent', 'sales_head'); const u = s.units.find(x => x.id === a.id)!, had = u ? unitPaid(u) : 0; need(u && ['reserved', 'contracted'].includes(u.status) && had > 0, 'Only a home with a payment is cancelled this way.'); need(!s.receipts.some(r => r.unit === u.id && r.status === 'sent'), 'A payment for this home is still being looked for.')
    need(!s.reqs.some(q => ['waiting', 'returned'].includes(q.status) && q.data?.unit === u.id), 'Another request for this home is still open.'); const keep = a.keep ?? 0, most = Math.min(had, Math.round(netPrice(u) * KEEP_MAX / 100)); need(Number.isInteger(keep) && keep >= 0 && keep <= most, `The company may keep at most ${birr(most)}.`)
    raise(s, who, 'unit_refund', 'construction', `Cancel home ${u.id}`, words(a.why, 6, 'Write why the buyer cancels.'), had - keep, { unit: u.id }, homeLines(u, had - keep))
  },
  contract(s, who, a) {
    only(who, 'agent'); const u = s.units.find(x => x.id === a.id)!; need(u.status === 'reserved', 'Only a reserved home can move to contract.'); need(!s.reqs.some(q => q.type === 'unit_contract' && q.status === 'waiting' && q.data.unit === u.id), 'The contract is already being checked.')
    raise(s, who, 'unit_contract', 'construction', `Contract for home ${u.id}`, 'Buyer papers are complete.', netPrice(u), { unit: u.id }, [['Buyer', u.buyer!], ['Price', birr(netPrice(u))], ['Paid so far', birr(unitPaid(u))], ['Final signing', 'On paper, through the legal route']])
  },
  /* ---------- Accounting ---------- */
  journal(s, who, a) {
    pays(who, a.div); need((a.text || '').trim().length > 3, 'Write what it is for.'); posInt(a.amount, 'Amount')
    for (const x of [a.debit, a.credit]) { need(Object.keys(ACC).includes(x), 'Choose both accounts.'); need(!LOCKED.includes(x), `${ACC[x][0]} follows daily work and cannot be changed by hand.`) }
    need(a.debit !== a.credit, 'The two accounts must be different.'); if (a.credit === '1010' || a.credit === '1000') need(bal(s, a.div, a.credit) >= a.amount, 'There is not enough money in that account.')
    raise(s, who, 'journal', a.div as Div, a.text.trim(), 'Entry prepared by hand.', a.amount, { div: a.div, lines: [[a.debit, a.amount], [a.credit, -a.amount]] }, [['Goes to', ACC[a.debit][0]], ['Comes from', ACC[a.credit][0]]])
  },
  earn(s, who) { only(who, 'fin_fitness'); const n = earnedNow(s); need(n > 0, 'Nothing new was earned since the last time.'); book(s, 'fitness', 'Income', 'Membership days used', [[2210, n], [4100, -n]]); log(s, who, `Moved ${birr(n)} to membership income`, 'Income') },
  /* ---------- Monthly tax reports: one person prepares, a second one agrees, then it is sent and paid ---------- */
  taxReady(s, who, a) {
    need(KINDS_TAX.includes(a.kind) && ['trading', 'construction', 'fitness'].includes(a.div) && taxMonths(s).includes(a.month), 'Choose a report.'); only(who, maker(a.kind, a.div)); const k = a.kind as TaxKind, d = a.div as Div, had = filingOf(s, k, d, a.month)
    const r = report(s, k, d, a.month), bad = r.problems.find(p => p.stop), mark = markOf(r); need(!had?.sent, 'This report was already sent.'); need(!bad, bad?.text || ''); need(!had || had.back || had.mark !== mark, 'This report is already prepared.')
    const f: Filing = { id: had?.id || id(s, 'RP'), kind: k, div: d, month: a.month, due: r.due, mark, by: who, at: s.now }; s.filings = [f, ...s.filings.filter(x => x !== had)]; log(s, who, `Prepared ${f.id}, ${TAX[k].name}`, f.id)
  },
  taxOk(s, who, a) { const f = filed(s, who, a.id); need(!f.ok && !f.back, 'This report does not wait for you.'); f.ok = { by: who, at: s.now }; log(s, who, `Agreed to ${f.id}, ${TAX[f.kind].name}`, f.id) },
  taxBack(s, who, a) { const f = filed(s, who, a.id, false), note = words(a.note, 4, 'Write what must be corrected.'); f.back = note; f.ok = undefined; log(s, who, `Sent back ${f.id}: ${note}`, f.id) },
  /* The money leaves on the day the report is sent. A month with more VAT paid than collected only settles the two against each other. */
  taxSent(s, who, a) {
    const f = filed(s, who, a.id), d = f.div; need(f.ok, 'Agree to the report first.'); const ref = words(a.ref, 4, 'Write the number the tax office gave you.').toUpperCase(); need(!s.filings.some(x => x.sent?.ref === ref), 'This number was already used.')
    const first = s.filings.find(x => x.kind === f.kind && x.div === d && x.month < f.month && !x.sent); need(!first && !(f.kind === 'vat' && taxMonths(s).some(m => m < f.month && !filingOf(s, 'vat', d, m)?.sent)), 'Send the report of the earlier month first.')
    const n = Math.max(0, f.due); need(cashOf(s, d) >= n, 'Not enough money.'); const tx = id(s, 'TX'), v = vatOf(s, d, f.month)
    if (f.kind === 'vat') { const use = Math.min(v.out, v.inn + v.before); book(s, d, tx, `${TAX.vat.name} ${f.month}`, [[2100, v.out], [1600, -use], [1010, -n]]) } else if (n) book(s, d, tx, `${TAX[f.kind].name} ${f.month}`, [[f.kind === 'held' ? 2120 : 2110, n], [1010, -n]])
    if (n) s.money.push({ at: s.now, div: d, dir: 'out', amount: n, text: TAX[f.kind].name, ref: tx }); f.sent = { by: who, at: s.now, ref, ...(n ? { tx } : {}) }; log(s, who, `Sent ${f.id}, ${TAX[f.kind].name}`, f.id)
  },
  tinSet(s, who, a) {
    const tin = String(a.tin || '').replace(/\s/g, ''); need(isTin(tin), 'A tax number has ten digits.')
    if (a.what === 'staff') { only(who, 'hr'); const e = s.staff.find(x => x.id === a.id)!; need(e, 'Not found.'); need(!s.staff.some(x => x !== e && x.tin === tin), 'Another person has this tax number.'); e.tin = tin; log(s, who, `Wrote the tax number of ${e.id}`, e.id) }
    else if (a.what === 'paper') { const p = s.papers.find(x => x.id === a.id)!; books(who, p?.div); need(p.tin, 'This bill was taken in without a tax number.'); for (const x of s.papers) if (x.div === p.div && x.party === p.party && x.tin) x.tno = tin; log(s, who, `Wrote the tax number of ${p.party}`, p.id) }
    else { const div = ['trading', 'construction', 'fitness'].includes(a.id) ? a.id : s.certs.some(c => c.contractor === a.id) ? 'construction' : ''; need(div, 'Not found.'); if (who !== 'finance' && who !== 'hr') books(who, div); s.firms[a.id] = tin; log(s, who, `Wrote the tax number of ${a.id === div ? DIV[div as Div].name : a.id}`, 'TIN') }
  },
  /* ---------- Payroll ---------- */
  staffSet(s, who, a) { only(who, 'hr'); const e = s.staff.find(x => x.id === a.id)!; need(e, 'Not found.'); need(!s.payruns.some(p => p.month === payMonth(s) && !['stopped', 'returned'].includes(p.status)), 'This month is already prepared.'); need(Number.isInteger(a.absent) && a.absent >= 0 && a.absent <= 26, 'Absent days must be between 0 and 26.'); need(Number.isFinite(a.overtime) && a.overtime >= 0 && a.overtime <= 80, 'Overtime must be between 0 and 80 hours.'); e.absent = a.absent; e.overtime = a.overtime; log(s, who, `Changed absence or overtime for ${e.id}`, e.id) },
  payNew(s, who) {
    only(who, 'hr'); const month = payMonth(s); need(!s.payruns.some(p => p.month === month && p.status !== 'stopped'), 'This month is already prepared.')
    const rows = payStaff(s, month), t = payLines(rows), k = id(s, 'PR'), q = raise(s, who, 'payroll', 'trading', `Payroll for ${s.staff.length} people`, 'Absence and overtime are checked.', t.amount, { run: k, month }, t.lines)
    s.payruns.unshift({ id: k, month, status: 'waiting', rows, reqId: q.id, at: s.now })
  },
  payOut(s, who, a) {
    only(who, 'finance', 'cfo'); const p = s.payruns.find(x => x.id === a.id)!; need(p?.status === 'approved', 'This payroll is not approved yet.')
    for (const d of ['trading', 'construction', 'fitness'] as Div[]) { const t = paySum(p.rows.filter(r => r.div === d)); need(cashOf(s, d) >= t.net, 'Not enough money.'); book(s, d, p.id, `Salaries ${p.month}`, [[5100, t.gross + t.employer], [2110, -(t.tax + t.pension + t.employer)], [1010, -t.net]]); s.money.push({ at: s.now, div: d, dir: 'out', amount: t.net, text: `Salaries ${p.month}`, ref: p.id }) }
    p.status = 'paid'; log(s, who, `Paid salaries for ${p.month}`, p.id)
  },
  /* ---------- Invoices ---------- */
  lineSet(s, who, a) { only(who, 'finance'); s.invoiceLine = !!a.on; log(s, who, a.on ? 'Invoice connection is on' : 'Invoice connection is off', 'Invoices') },
  invSend(s, who) { only(who, 'finance'); need(s.invoiceLine, 'The connection is off. Invoices wait safely until it returns.'); const w = s.invoices.filter(v => v.status === 'waiting'); need(w.length, 'Nothing is waiting.'); for (const v of w) { v.status = 'registered'; v.reg = testReg(v) } log(s, who, `Registered ${w.length} waiting invoices`, 'Invoices') },
  saleBack(s, who, a) {
    only(who, 'fin_trading'); const v = s.invoices.find(x => x.id === a.id)!, x = s.sales.find(z => z.id === v?.ref)!; need(v && x && v.kind === 'invoice', 'Only a showroom sale can be returned here.'); need(x.status === 'done', 'This sale was already returned.'); need(v.status === 'registered', 'Register the invoice first.'); need((a.why || '').trim().length > 3, 'Write why it came back.')
    need(x.method !== 'Cheque' || !s.cheques.some(c => c.customer === x.customer && c.amount === x.total && c.status !== 'cleared'), 'Wait until the cheque is cleared.')
    const g = goods(s); for (const l of items(x)) sku(s, l.sku).stock[x.loc] += l.qty; const cost = goods(s) - g, c = s.customers.find(z => z.name === x.customer), onAcc = x.method === 'Credit' ? Math.min(c?.balance || 0, x.total) : 0, pay = x.total - onAcc
    if (c) c.balance -= onAcc
    need(bal(s, 'trading', x.method === 'Cash' ? '1000' : '1010') >= pay, 'Not enough money in that account.')
    book(s, 'trading', x.id, `Returned by ${x.customer}`, [[4000, x.net], [2100, x.total - x.net], [1100, -onAcc], [x.method === 'Cash' ? 1000 : 1010, -pay], [1200, cost], [5000, -cost]])
    if (pay) s.money.push({ at: s.now, div: 'trading', dir: 'out', amount: pay, text: `Return of ${x.id}`, ref: x.id, cash: x.method === 'Cash' })
    x.status = 'returned'; invoice(s, 'trading', 'credit', x.customer, a.why.trim(), x.total, x.total - x.net, x.id, v.id); log(s, who, `Credit note for ${v.id}: ${a.why.trim()}`, v.id)
  },
  /* ---------- Bank ---------- */
  bankGet(s, who) {
    only(who, 'finance', 'cfo', ...Object.values(FIN)); let n = 0
    for (const m of s.money) if ((role(who).div === 'central' || role(who).div === m.div) && m.ref !== 'opening' && !m.cash && !s.feed.some(f => f.ref === m.ref && f.div === m.div && Math.abs(f.amount) === m.amount && f.at === m.at)) { s.feed.unshift({ id: id(s, 'BL'), div: m.div, at: m.at, text: m.dir === 'in' ? 'Money received' : 'Payment sent', ref: m.ref, amount: m.dir === 'in' ? m.amount : -m.amount, status: 'matched', note: m.text }); n++ }
    log(s, who, `Read the bank list, ${n} new lines`, 'Bank')
  },
  bankFee(s, who, a) { const f = s.feed.find(x => x.id === a.id)!; books(who, f?.div); need(f?.status === 'open' && f.amount < 0, 'This line is already settled.'); const n = -f.amount; book(s, f.div, f.ref, f.text, [[5200, n], [1010, -n]]); s.money.push({ at: f.at, div: f.div, dir: 'out', amount: n, text: f.text, ref: f.ref }); f.status = 'posted'; f.note = ACC[5200][0]; log(s, who, `Recorded ${f.text}, ${birr(n)}`, f.ref) },
  bankUnit(s, who, a) { const f = s.feed.find(x => x.id === a.id)!; books(who, f?.div); need(f?.status === 'open' && f.amount > 0, 'This line is already settled.'); H.unitPay(s, 'fin_construction', { id: a.unit, amount: f.amount, method: 'Bank transfer', ref: f.ref }); s.money[s.money.length - 1].at = f.at; f.status = 'posted'; f.note = `Home ${a.unit}` },
  /* ---------- Signing certificates ---------- */
  keyNew(s, who, a) {
    const j = a.jwk; need(['ceo', 'cfo', 'coo', 'md_trading', 'md_construction', 'md_fitness', 'pm'].includes(who), 'Only managers need a certificate.'); need(j && j.kty === 'EC' && j.crv === 'P-256' && /^[\w-]{43}$/.test(j.x) && /^[\w-]{43}$/.test(j.y), 'The key is not valid.')
    for (const k of s.keys) if (k.role === who) k.status = 'replaced'
    const serial = `TEST-${s.day.slice(0, 4)}-${++s.seq}`; s.keys.unshift({ serial, role: who, jwk: { kty: 'EC', crv: 'P-256', x: j.x, y: j.y }, from: s.now, to: s.now + 365 * DAY, status: 'valid' }); log(s, who, `Received test certificate ${serial}`, serial)
  },
  /* ---------- Fitness ---------- */
  checkin(s, who, a) {
    only(who, 'reception'); const m = s.members.find(x => x.id === a.id)!, st = mState(s, m), ok = st === 'active' || st === 'expiring'
    need(!s.checkins.some(c => c.id === m.id && c.ok && dayKey(c.at) === s.day), `${m.name} is already checked in today.`)
    s.checkins.unshift({ at: s.now, id: m.id, ok, why: ok ? '' : st === 'frozen' ? 'Plan is frozen' : 'Plan has ended' }); if (ok) { m.visits++; m.last = s.now }
    log(s, who, ok ? `${m.name} checked in` : `${m.name} stopped at the desk, plan ${st === 'frozen' ? 'frozen' : 'ended'}`, m.id)
  },
  renew(s, who, a) {
    only(who, 'reception'); const m = s.members.find(x => x.id === a.id)!, p = PLANS[a.plan]; need(p, 'Choose a plan.'); need(!m.frozen, 'Unfreeze the plan first.'); need(['Cash', 'Telebirr', 'Bank transfer'].includes(a.method), 'Choose how it was paid.'); if (a.method === 'Cash') need(!closedToday(s, 'gym'), 'The cash is closed for today.')
    const from = Math.max(m.end, s.now); const left = m.end > s.now ? m.paid * Math.min(1, (m.end - s.now) / (m.span || PLANS[m.plan].days * DAY)) : 0; m.prevEnd = m.end; m.start = from; m.end = from + p.days * DAY; m.plan = a.plan; m.paid = p.price + left; m.span = m.end - s.now; member(s, m.name, a.plan, p.price, a.method, m.id)
    s.money.push({ at: s.now, div: 'fitness', dir: 'in', amount: p.price, text: `${a.plan} plan, ${m.name}, ${a.method}`, ref: m.id, cash: a.method === 'Cash' }); log(s, who, `Renewed ${m.name}, ${a.plan}`, m.id)
  },
  join(s, who, a) {
    only(who, 'reception'); const p = PLANS[a.plan]; need(p, 'Choose a plan.'); need((a.name || '').trim().length > 3, 'Write the full name.'); need(/^0[79]\d{8}$/.test(a.phone || ''), 'The phone number should have 10 digits and start with 09 or 07.'); need(!s.members.some(m => m.phone === a.phone), 'This phone number is already registered.')
    const k = id(s, 'M').replace(' ', ''); s.members.unshift({ id: k, name: a.name.trim(), phone: a.phone, plan: a.plan, start: s.now, end: s.now + p.days * DAY, paid: p.price, visits: 0 }); need(['Cash', 'Telebirr', 'Bank transfer'].includes(a.method), 'Choose how it was paid.'); member(s, a.name.trim(), a.plan, p.price, a.method, k)
    s.money.push({ at: s.now, div: 'fitness', dir: 'in', amount: p.price, text: `${a.plan} plan, ${a.name.trim()}, ${a.method}`, ref: k, cash: a.method === 'Cash' }); log(s, who, `New member ${a.name.trim()}`, k); if (a.lead) closeLead(s, who, a.lead, `Member ${k}`)
  },
  freeze(s, who, a) {
    only(who, 'reception', 'md_fitness'); const m = s.members.find(x => x.id === a.id)!
    if (m.frozen) { m.end += s.now - m.frozen; m.frozen = undefined; log(s, who, `Unfroze ${m.name}`, m.id) } else { need(m.end > s.now, 'An ended plan cannot be frozen.'); m.frozen = s.now; log(s, who, `Froze ${m.name}`, m.id) }
  },
  memberBack(s, who, a) {
    only(who, 'reception', 'sup_fitness'); const m = s.members.find(x => x.id === a.id)!; need(m, 'Choose a member.'); const top = unused(s, m); need(top > 0, 'No paid days are left.'); posInt(a.amount, 'Amount'); need(a.amount <= top, `The unused days are worth ${birr(top)}.`); need(!s.reqs.some(q => q.type === 'gym_refund' && ['waiting', 'returned'].includes(q.status) && q.data.member === m.id), 'A refund for this member is already being decided.')
    raise(s, who, 'gym_refund', 'fitness', `Refund for ${m.name}`, words(a.why, 6, 'Write why the member leaves.'), a.amount, { member: m.id }, [['Plan', m.plan], ['Unused days are worth', birr(top)], ['Paid back by', 'Bank transfer']])
  },
  book(s, who, a) {
    only(who, 'reception'); const v = SERVICES[a.service]; need(v, 'Choose a service.'); need((a.client || '').trim().length > 2, 'Write the client name.')
    need(v.staff.includes(a.therapist), `${a.therapist} does not do this service.`); need(v.rooms.includes(a.room), 'This service needs another room.'); need(a.start > s.now, 'Choose a time later than now.')
    const h = new Date(a.start).getHours(); need(h >= 9 && a.start + v.mins * 60e3 <= new Date(a.start).setHours(21, 0, 0, 0), 'The spa is open from 9:00 to 21:00.')
    const c = clash(s, a); need(!c, c); const k = id(s, 'SP').replace(' ', ''); s.bookings.push({ id: k, service: a.service, therapist: a.therapist, room: a.room, start: a.start, client: a.client.trim(), status: 'booked' }); log(s, who, `Booked ${a.service} for ${a.client.trim()}`, k)
  },
  bookMove(s, who, a) {
    if (a.to === 'done') only(who, 'reception', 'cashier_fitness'); else only(who, 'reception'); const how = a.method || 'Telebirr'; need(['Cash', 'Telebirr', 'Bank transfer'].includes(how), 'Choose how it was paid.'); if (how === 'Cash') need(!closedToday(s, 'gym'), 'The cash is closed for today.'); const b = s.bookings.find(x => x.id === a.id)!; need(b.status === 'booked' || b.status === 'arrived', 'This booking is finished.')
    if (a.to === 'arrived' || a.to === 'noshow') need(b.status === 'booked', 'The client already arrived.')
    if (a.to === 'done') need(b.status === 'arrived', 'Mark the client as arrived first.')
    need(['arrived', 'noshow', 'done'].includes(a.to), 'Unknown step.'); b.status = a.to; if (a.to === 'done') { const t = SERVICES[b.service].price, v = splitVat(t); book(s, 'fitness', b.id, `${b.service}, ${b.client}`, [[how === 'Cash' ? 1000 : 1010, t], [4110, -v.net], [2100, -v.vat]]); invoice(s, 'fitness', 'invoice', b.client, b.service, t, v.vat, b.id) }
    if (a.to === 'done') s.money.push({ at: s.now, div: 'fitness', dir: 'in', amount: SERVICES[b.service].price, text: `${b.service}, ${b.client}`, ref: b.id, cash: how === 'Cash' }); log(s, who, `${b.id} is ${a.to === 'noshow' ? 'a no show' : a.to}`, b.id)
  },
  classJoin(s, who, a) {
    only(who, 'reception'); const c = s.classes.find(x => x.id === a.id)!, m = s.members.find(x => x.id === a.member)!; need(m, 'Choose a member.'); need(c.start > s.now, 'This class has started.'); need(['active', 'expiring'].includes(mState(s, m)), `${m.name} has no active plan.`); need(c.booked < c.cap, 'This class is full.'); need(!c.names.includes(m.name), 'Already booked.')
    c.names.push(m.name); c.booked++; log(s, who, `${m.name} joined ${c.name}`, c.id)
  },
  /* ---------- Paper bills: the bookkeeper types, the accountant checks, the finance head pays, all inside one company ---------- */
  papers(s, who, a) {
    only(who, ...Object.values(BOOK)); need(Array.isArray(a.rows) && a.rows.length > 0 && a.rows.length <= 30, 'Type between 1 and 30 papers.'); const batch = id(s, 'BT'); let sum = 0
    for (const r of a.rows) { need(r?.div === role(who).div, 'You type only the papers of your own company.'); const p = paper(s, r); sum += p.net + p.vat; s.papers.unshift({ ...p, id: id(s, 'BI'), batch, acc: '5200', at: s.now, due: s.now + 30 * DAY, by: who, status: 'entered' }) }
    need(sum === a.total, `The papers add up to ${birr(sum)}, but the written total is ${birr(Number(a.total) || 0)}. Check them again.`); log(s, who, `Typed ${a.rows.length} papers, ${birr(sum)}`, batch)
  },
  paperFix(s, who, a) { const p = s.papers.find(x => x.id === a.id)!; need(p, 'Not found.'); only(who, BOOK[p.div]); need(a.rows?.[0]?.div === p.div, 'The company of a paper cannot change.'); need(p.status === 'returned', 'This paper is not waiting for a correction.'); Object.assign(p, paper(s, a.rows?.[0], p.id), { status: 'entered', note: undefined, at: s.now }); log(s, who, `Corrected ${p.id}`, p.id) },
  paperBack(s, who, a) { const p = s.papers.find(x => x.id === a.id)!; books(who, p?.div); need(p.status === 'entered', 'This paper was already handled.'); need(p.kind !== 'wages', 'Day wages come from the attendance list. Speak with the timekeeper.'); need((a.note || '').trim().length > 3, 'Write what must be corrected.'); p.status = 'returned'; p.note = a.note.trim(); log(s, who, `Sent back paper ${p.id}`, p.id) },
  paperPost(s, who, a) {
    const p = s.papers.find(x => x.id === a.id)!; books(who, p?.div); need(p.status === 'entered', 'This paper was already handled.'); need(PAPER_ACC.includes(a.acc), 'Choose where the cost belongs.')
    p.acc = a.acc; p.status = 'posted'; book(s, p.div, p.id, `${p.what}, ${p.party}`, [[p.acc, p.net], [1600, p.vat], [2120, -p.wht], [2000, -toPay(p)]]); log(s, who, `Checked paper ${p.id} into the books`, p.id)
  },
  paperPay(s, who, a) { const p = s.papers.find(x => x.id === a.id)!; need(p, 'Not found.'); pays(who, p.div); need(p?.status === 'posted', 'The accountant checks it first.'); need(mayPay(p), `This bill is large. The ${role(okNext(p) || 'cfo').title} agrees first.`); const n = toPay(p); need(cashOf(s, p.div) >= n, 'Not enough money.'); p.status = 'paid'; book(s, p.div, p.id, `Paid ${p.party}`, [[2000, n], [1010, -n]]); s.money.push({ at: s.now, div: p.div, dir: 'out', amount: n, text: `Paid ${p.party}`, ref: p.id }); log(s, who, `Paid ${p.id}, ${birr(n)}`, p.id) },
  payMany(s, who, a) { need(Array.isArray(a.rows) && a.rows.length > 0 && a.rows.length <= 60, 'Choose at least one bill.'); for (const x of a.rows) H.paperPay(s, who, { t: 'paperPay', id: x }) },
  paperOk(s, who, a) { const p = s.papers.find(x => x.id === a.id)!; need(p, 'Not found.'); need(okNext(p) === who, 'This bill does not wait for you.'); p.ok = [...(p.ok || []), who]; log(s, who, `Agreed to pay ${p.party}, ${birr(toPay(p))}`, p.id) },
  /* No to a large bill: the entry is turned round and the accountant looks again. */
  paperNo(s, who, a) { const p = s.papers.find(x => x.id === a.id)!; need(p, 'Not found.'); need(okNext(p) === who, 'This bill does not wait for you.'); const note = words(a.note, 4, 'Write why.'); book(s, p.div, p.id, `Taken back: ${p.what}, ${p.party}`, [[p.acc, -p.net], [1600, -p.vat], [2120, p.wht], [2000, toPay(p)]]); p.status = 'entered'; p.ok = []; p.note = note; log(s, who, `Sent ${p.id} back to the accountant: ${note}`, p.id) },
  closeSeen(s, who, a) {
    const c = s.closes.find(x => x.loc === a.loc && x.day === a.day)!; need(c, 'Not found.'); const d = TILLS[c.loc].div, off = c.counted - c.expected; pays(who, d); need(off !== 0 && !c.seen, 'Nothing to settle here.'); c.seen = words(a.note, 4, 'Write what you decided.')
    const k = id(s, 'CD'); book(s, d, k, `${TILLS[c.loc].name} cash ${off < 0 ? 'short' : 'over'}`, [[1000, off], [5220, -off]]); s.money.push({ at: s.now, div: d, dir: off < 0 ? 'out' : 'in', amount: Math.abs(off), text: 'Cash difference', ref: k }); if (c.loc === 'office') s.float += off; log(s, who, `Settled the cash difference of ${TILLS[c.loc].name}: ${c.seen}`, k)
  },
  refill(s, who) { only(who, 'fin_construction'); const n = FLOAT - s.float; need(n > 0, 'The office cash is full.'); need(bal(s, 'construction', '1010') >= n, 'Not enough money in the bank.'); s.float = FLOAT; const k = id(s, 'FL'); book(s, 'construction', k, 'Office cash filled again', [[1000, n], [1010, -n]]); log(s, who, `Filled the office cash with ${birr(n)}`, k) },
  /* ---------- Cash desk ---------- */
  slip(s, who, a) {
    only(who, 'cashier', 'cashier_construction', 'cashier_fitness'); const loc = TILL[who]!, div = TILLS[loc].div; need(!closedToday(s, loc), 'The cash is closed for today.'); need((a.to || '').trim().length > 2, 'Write who received the money.'); need((a.what || '').trim().length > 2, 'Write what it was for.'); posInt(a.amount, 'Amount'); need(SLIP_ACC.includes(a.acc), 'Choose the kind of cost.')
    need(a.amount <= SLIP_MAX, `One slip can be at most ${birr(SLIP_MAX)}. Larger costs need a bill.`); need(expectedCash(s, loc) >= a.amount, `The drawer has only ${birr(expectedCash(s, loc))} from today.`)
    const k = id(s, 'PC'); s.slips.unshift({ id: k, at: s.now, loc, to: a.to.trim(), what: a.what.trim(), acc: a.acc, amount: a.amount }); if (loc === 'office') s.float -= a.amount; book(s, div, k, `${a.what.trim()}, ${a.to.trim()}`, [[a.acc, a.amount], [1000, -a.amount]]); s.money.push({ at: s.now, div, dir: 'out', amount: a.amount, text: a.what.trim(), ref: k, cash: true }); log(s, who, `Paid ${birr(a.amount)} from the drawer`, k)
  },
  /* ---------- Day workers ---------- */
  mark(s, who, a) {
    only(who, 'timekeeper'); need(!s.sheet, 'Today was already sent.'); need(a.marks && typeof a.marks === 'object', 'Nothing to mark.')
    for (const [k, m] of Object.entries(a.marks) as [string, any][]) { need(s.crew.some(w => w.id === k), 'This person is not on the list.'); need([0, 0.5, 1].includes(m?.d), 'Choose full, half or absent.'); need(Number.isInteger(m.ot) && m.ot >= 0 && m.ot <= 4, 'Extra hours must be between 0 and 4.'); s.marks[k] = { d: m.d, ot: m.d === 1 ? m.ot : 0 } }
  },
  crewAdd(s, who, a) { only(who, 'timekeeper'); need(!s.sheet, 'Today was already sent.'); need((a.name || '').trim().length > 2, 'Write the name.'); need(TEAMS.includes(a.team), 'Choose a team.'); posInt(a.rate, 'Day pay'); need(a.rate <= 3000, 'Day pay above 3,000 needs the project manager.'); const k = id(s, 'W').replace(' ', ''); s.crew.push({ id: k, name: a.name.trim(), trade: (a.trade || '').trim() || 'Helper', team: a.team, rate: a.rate }); log(s, who, `Added day worker ${a.name.trim()}`, k) },
  sheetSend(s, who) {
    only(who, 'timekeeper'); need(!s.sheet, 'Today was already sent.'); const left = s.crew.filter(w => !s.marks[w.id]).length; need(!left, `${left} people are not marked yet.`)
    const days = s.crew.reduce((n, w) => n + s.marks[w.id].d, 0), amount = s.crew.reduce((n, w) => n + wage(w.rate, s.marks[w.id]), 0); need(amount > 0, 'Nobody worked today.'); s.sheet = { at: s.now, days, amount }; const k = id(s, 'BI')
    s.papers.unshift({ id: k, batch: 'Attendance', div: 'construction', kind: 'wages', doc: s.day, party: 'Day workers', what: 'Day wages', tin: true, acc: '5100', net: amount, vat: 0, wht: 0, at: s.now, due: s.now + 3 * DAY, by: who, status: 'entered' }); log(s, who, `Sent the attendance, ${birr(amount)}`, k)
  },
  /* ---------- Site store ---------- */
  siteOut(s, who, a) { only(who, 'site_store'); const k = sku(s, a.sku); need(k, 'Choose an item.'); posInt(a.qty, 'Quantity'); need((s.site[a.sku] || 0) >= a.qty, `The site store has only ${num(s.site[a.sku] || 0)}.`); need(TEAMS.includes(a.to), 'Choose a team.'); need((a.place || '').trim().length > 1, 'Write where it will be used.'); s.site[a.sku] -= a.qty; const n = id(s, 'SI'); s.issues.unshift({ id: n, at: s.now, sku: a.sku, qty: a.qty, kind: 'out', to: a.to, place: a.place.trim() }); log(s, who, `Gave out ${num(a.qty)} ${k.name}`, n) },
  siteCount(s, who, a) { only(who, 'site_store'); const k = sku(s, a.sku); need(k && a.sku in s.site, 'Choose an item.'); need(Number.isInteger(a.count) && a.count >= 0 && a.count < 1e6, 'Write the counted number.'); const d = a.count - s.site[a.sku]; if (d) need((a.why || '').trim().length > 3, 'The count is different. Write why.'); s.site[a.sku] = a.count; const n = id(s, 'SI'); s.issues.unshift({ id: n, at: s.now, sku: a.sku, qty: d, kind: 'count', to: '', place: d ? a.why.trim() : 'Count agrees' }); log(s, who, `Counted ${k.name} on the site`, n) },
  /* ---------- Gym and spa staff ---------- */
  checkup(s, who, a) {
    only(who, 'trainer'); need(s.coached.includes(a.member), 'This member trains with somebody else.'); const m = s.members.find(x => x.id === a.member)!, r = (v: any, lo: number, hi: number, w: string) => need(Number.isFinite(v) && v >= lo && v <= hi, `${w} must be between ${lo} and ${hi}.`)
    r(a.weight, 30, 250, 'Weight'); r(a.waist, 40, 200, 'Waist'); r(a.push, 0, 200, 'Push ups'); need(!s.checkups.some(c => c.member === a.member && s.now - c.at < 7 * DAY), 'This member was checked less than a week ago.')
    const k = id(s, 'CU'); s.checkups.unshift({ id: k, member: a.member, at: s.now, weight: a.weight, waist: a.waist, push: a.push }); log(s, who, `Checked ${m.name}`, k)
  },
  classCame(s, who, a) { only(who, 'trainer'); const c = s.classes.find(x => x.id === a.id)!; need(c && c.trainer === role(who).person.split(' ')[0], 'This class has another trainer.'); need(c.start <= s.now, 'The class has not started.'); need(Number.isInteger(a.came) && a.came >= 0 && a.came <= c.booked, `The count must be between 0 and ${c.booked}.`); c.came = a.came; log(s, who, `${a.came} people came to ${c.name}`, c.id) },
  treated(s, who, a) {
    only(who, 'therapist', 'bath'); const b = s.bookings.find(x => x.id === a.id)!; need(b && b.therapist === role(who).person.split(' ')[0], 'This client has another therapist.'); need(b.status === 'arrived' && !b.ready, 'The desk marks the client as arrived first.')
    for (const k of Object.keys(USE[b.service])) { const q = a.used?.[k], x = s.supplies.find(v => v.id === k)!; need(Number.isInteger(q) && q >= 0 && q <= 500, 'Check the products used.'); need(x.left >= q, `Only ${num(x.left)} ${x.unit} of ${x.name} is left.`); x.left -= q }
    b.ready = s.now; b.note = String(a.note || '').trim().slice(0, 120) || undefined; log(s, who, `Finished ${b.service}`, b.id)
  },
  /* ---------- Cash to the bank: the cashier takes it, the finance head confirms it ---------- */
  bankIn(s, who, a) {
    only(who, 'cashier', 'cashier_fitness', 'showroom'); need(who !== 'showroom', `The ${role('cashier').title} takes this cash to the bank.`); const loc = base(who) === 'showroom' ? locOf(who) : TILL[who]!, c = closedToday(s, loc); need(c, 'Count and close the drawer first.'); need(c!.counted > 0, 'There is no cash to take to the bank.'); need(!s.drops.some(x => x.loc === loc && dayKey(x.at) === s.day), 'Today was already taken to the bank.')
    const ref = words(a.ref, 4, 'Write the number on the bank slip.').toUpperCase(); need(!s.drops.some(x => x.ref === ref), 'This bank slip was already used.'); const k = id(s, 'BD'); s.drops.unshift({ id: k, at: s.now, loc, amount: c!.counted, ref, by: who, status: 'sent' }); log(s, who, `Took ${birr(c!.counted)} to the bank, slip ${ref}`, k)
  },
  bankSeen(s, who, a) { const x = s.drops.find(v => v.id === a.id)!; need(x, 'Not found.'); const d = TILLS[x.loc].div; pays(who, d); need(x.status === 'sent', 'This slip was already confirmed.'); need(bal(s, d, '1000') >= x.amount, 'The books do not hold that much cash.'); x.status = 'seen'; book(s, d, x.id, `${TILLS[x.loc].name} cash to the bank, ${x.ref}`, [[1010, x.amount], [1000, -x.amount]]); log(s, who, `Confirmed bank slip ${x.ref}`, x.id) },
  slipFile(s, who, a) { const x = s.slips.find(v => v.id === a.id)!; need(x, 'Not found.'); only(who, BOOK[TILLS[x.loc].div]); need(!x.filed, 'This receipt is already filed.'); x.filed = true; log(s, who, `Filed the receipt of ${x.id}`, x.id) },
  /* ---------- People who owe money ---------- */
  call(s, who, a) {
    only(who, 'collector', 'sales_head'); const div: Div = who === 'collector' ? 'trading' : 'construction', c = div === 'trading' ? s.customers.find(x => x.id === a.key) : s.units.find(x => x.id === a.key && x.buyer); need(c, 'Choose who was called.')
    const text = words(a.text, 4, 'Write what was said.'); if (a.promise !== undefined) need(Number.isFinite(a.promise) && a.promise >= s.now - DAY && a.promise <= s.now + 90 * DAY, 'The promised day must be within 90 days.'); const name = 'buyer' in c! ? c!.buyer! : (c as { name: string }).name, k = id(s, 'CL'); s.calls.unshift({ id: k, at: s.now, div, key: a.key, name, text, promise: a.promise, by: who }); log(s, who, `Called ${name}`, k)
  },
  collect(s, who, a) {
    only(who, 'collector'); const c = s.customers.find(x => x.id === a.key)!; need(c, 'Choose a customer.'); posInt(a.amount, 'Amount'); need(a.amount <= c.balance, `${c.name} owes only ${birr(c.balance)}.`); const ref = words(a.ref, 4, 'Write the bank or cheque number.').toUpperCase(); need(!s.money.some(m => m.ref === ref) && !s.cheques.some(x => x.id === ref), 'This number was already used.')
    if (a.method === 'Cheque') { need(Number.isFinite(a.due) && a.due >= s.now - DAY && a.due <= s.now + 180 * DAY, 'Choose the date on the cheque.'); s.cheques.unshift({ id: ref, customer: c.name, bank: 'To record', amount: a.amount, due: a.due, status: 'held' }); log(s, who, `Took a cheque of ${birr(a.amount)} from ${c.name}`, ref); return }
    need(a.method === 'Bank transfer', 'Customers on credit pay by bank or cheque.'); c.balance -= a.amount; if (!c.balance) c.late = 0; book(s, 'trading', ref, `Paid by ${c.name}`, [[1010, a.amount], [1100, -a.amount]]); s.money.push({ at: s.now, div: 'trading', dir: 'in', amount: a.amount, text: `Paid by ${c.name}`, ref }); log(s, who, `${c.name} paid ${birr(a.amount)}`, ref)
  },
  /* ---------- Small site purchases: the site asks, three offers, one decision, then the bill ---------- */
  buyAsk(s, who, a) {
    only(who, 'foreman', 'engineer', 'site_store', 'sup_fitness', 'attendant'); const div = role(who).div as Div, what = words(a.what, 3, 'Write what is needed.'), place = words(a.place, 2, 'Write where it will be used.'), unit = words(a.unit, 1, 'Write the unit.'); posInt(a.qty, 'Quantity'); if (a.supply) need(div === 'fitness' && s.supplies.some(x => x.id === a.supply), 'Choose a product.')
    const k = id(s, 'BY'); s.buys.unshift({ id: k, div, supply: a.supply || undefined, at: s.now, what, qty: a.qty, unit: unit.slice(0, 20), place, by: who, quotes: [], status: 'asked' }); log(s, who, `Asked for ${what}`, k)
  },
  buyQuote(s, who, a) {
    const b = s.buys.find(x => x.id === a.id)!; need(b, 'Not found.'); only(who, BUYER[b.div]); need(b.status === 'asked', 'This one already has its offers.'); need(Array.isArray(a.quotes) && a.quotes.length === 3, 'Three offers are needed.')
    b.quotes = a.quotes.map((q: any) => { const party = words(q?.party, 3, 'Write the name of each supplier.'); posInt(q.price, `The price of ${party}`); return { party: party.slice(0, 60), price: q.price } }); need(new Set(b.quotes.map(q => q.party.toLowerCase())).size === 3, 'The three offers must come from different suppliers.'); need(Math.min(...b.quotes.map(q => q.price)) <= BUY_MAX, `Above ${birr(BUY_MAX)} this needs a contract, not a small purchase.`); b.status = 'quoted'; log(s, who, `Collected three offers for ${b.what}`, b.id)
  },
  buyAgree(s, who, a) {
    const b = s.buys.find(x => x.id === a.id)!; need(b, 'Not found.'); pays(who, b.div); need(b.status === 'quoted', 'The offers are not ready.'); const q = b.quotes[a.pick]; need(q, 'Choose one offer.'); need(q.price <= BUY_MAX, `Above ${birr(BUY_MAX)} this needs a contract, not a small purchase.`)
    if (q.price > Math.min(...b.quotes.map(x => x.price))) b.why = words(a.why, 4, 'This is not the lowest offer. Write why.'); b.pick = a.pick; b.status = q.price > BUY_HEAD ? 'boss' : 'agreed'; log(s, who, `Chose ${q.party} for ${b.what}`, b.id)
  },
  buyOk(s, who, a) { const b = s.buys.find(x => x.id === a.id)!; need(b, 'Not found.'); only(who, HEAD[b.div]); need(b.status === 'boss', 'This purchase does not wait for you.'); if (a.yes) { b.status = 'agreed'; log(s, who, `Agreed to buy ${b.what}`, b.id) } else { b.why = words(a.note, 4, 'Write why.'); b.status = 'quoted'; b.pick = undefined; log(s, who, `Sent the purchase back: ${b.why}`, b.id) } },
  buyDone(s, who, a) {
    const b = s.buys.find(x => x.id === a.id)!; need(b, 'Not found.'); only(who, BUYER[b.div]); need(b.status === 'agreed', 'The finance head decides first.'); const q = b.quotes[b.pick!], p = paper(s, { div: b.div, kind: 'goods', doc: a.doc, party: q.party, what: b.what, net: q.price, vat: true, tin: a.tin !== false }), k = id(s, 'BI')
    s.papers.unshift({ ...p, id: k, batch: b.id, acc: '5200', at: s.now, due: s.now + 14 * DAY, by: who, status: 'entered' }); b.status = 'bought'; b.paper = k; if (b.supply) s.supplies.find(x => x.id === b.supply)!.left += b.qty; log(s, who, `Bought ${b.what} from ${q.party}`, b.id)
  },
  /* ---------- The foreman ---------- */
  planSet(s, who, a) { only(who, 'foreman'); need(TEAMS.includes(a.team), 'Choose a team.'); const work = words(a.work, 4, 'Write the work of the day.'), place = words(a.place, 2, 'Write the floor or area.'), old = s.plan.find(p => p.team === a.team); need(!old?.result, 'This team was already reported.'); if (old) Object.assign(old, { work, place }); else s.plan.push({ team: a.team, work, place }); log(s, who, `Planned the ${a.team}`, 'Plan') },
  planEnd(s, who, a) { only(who, 'foreman'); const p = s.plan.find(x => x.team === a.team)!; need(p && !p.result, 'This team was already reported.'); need(['done', 'part', 'no'].includes(a.result), 'Choose how it went.'); const note = String(a.note || '').trim().slice(0, 120); if (a.result !== 'done') need(note.length > 3, 'Write what stopped the work.'); p.result = a.result; p.note = note || undefined; log(s, who, `${a.team}: ${a.result === 'done' ? 'finished' : a.result === 'part' ? 'partly finished' : 'not started'}`, 'Plan') },
  safe(s, who, a) { only(who, 'foreman'); need(SAFETY.includes(a.item), 'Unknown point.'); s.safety = s.safety.includes(a.item) ? s.safety.filter(x => x !== a.item) : [...s.safety, a.item]; if (s.safety.length === SAFETY.length) log(s, who, 'Finished the safety check', 'Safety') },
  /* ---------- Proforma, order, warehouse, road ---------- */
  quoteNew(s, who, a) {
    only(who, 'seller', 'showroom'); const customer = words(a.customer, 3, 'Write the name of the customer.'), phone = String(a.phone || '').trim(); need(/^(\+251|0)[79]\d{8}$/.test(phone.replace(/\s/g, '')), 'Write a phone number with ten digits.')
    const tin = String(a.tin || '').trim(); need(!tin || /^\d{10}$/.test(tin), 'The tax number has ten digits.'); need(Array.isArray(a.lines) && a.lines.length > 0 && a.lines.length <= 40, 'Add at least one item.'); need(new Set(a.lines.map((l: any) => l?.sku)).size === a.lines.length, 'Write each item once.')
    for (const l of a.lines) { need(s.skus.some(k => k.id === l?.sku), 'Choose an item.'); posInt(l.qty, 'Quantity'); need(l.qty <= 1_000_000, 'That quantity is too large.'); need(sku(s, l.sku).price > 0, `${sku(s, l.sku).name} has no price yet.`) }
    const disc = a.disc ?? 0; need(Number.isFinite(disc) && disc >= 0 && disc <= may(s.control, 'ceo'), `The discount must be between 0 and ${may(s.control, 'ceo')}%.`)
    const lines = a.lines.map((l: any) => ({ sku: l.sku, qty: l.qty, price: priceFor(s, customer, l.sku) })), k = id(s, 'PF'), boss = askWhom(s.control, who, disc).pop()
    s.quotes.unshift({ id: k, at: s.now, by: who, customer, phone, tin: tin || undefined, doc: String(a.doc || '').trim().slice(0, 40) || undefined, lines, disc, ...sum(lines, disc), until: s.now + QUOTE_DAYS * DAY, status: boss ? 'boss' : 'sent', ask: boss }); log(s, who, `Wrote proforma ${k} for ${customer}`, k); if (a.lead) closeLead(s, who, a.lead, `Proforma ${k}`)
  },
  quoteOk(s, who, a) { const q = s.quotes.find(x => x.id === a.id)!; need(q?.status === 'boss', 'This proforma does not wait for a discount.'); need(who === q.ask, `Only the ${role(q.ask!).title} can do this.`); if (a.yes) { q.status = 'sent'; q.until = s.now + QUOTE_DAYS * DAY; log(s, who, `Agreed to ${q.disc}% discount`, q.id) } else { q.why = words(a.why, 4, 'Write why.'); q.disc = Math.min(q.disc, may(s.control, q.by)); Object.assign(q, sum(q.lines, q.disc)); q.status = 'sent'; log(s, who, `Set the discount to ${q.disc}%`, q.id) } },
  quoteLost(s, who, a) { only(who, 'seller', 'showroom'); const q = s.quotes.find(x => x.id === a.id)!; need(q?.status === 'sent', 'This proforma is not open.'); ours(who, q.by); q.why = words(a.why, 4, 'Write why.'); q.status = 'lost'; log(s, who, `${q.customer} did not buy`, q.id) },
  quoteAgain(s, who, a) { only(who, 'seller', 'showroom'); const q = s.quotes.find(x => x.id === a.id)!; need(q && expired(s, q), 'This proforma is still good.'); ours(who, q.by); for (const l of q.lines) l.price = priceFor(s, q.customer, l.sku); Object.assign(q, sum(q.lines, q.disc)); q.until = s.now + QUOTE_DAYS * DAY; log(s, who, 'Renewed the proforma at the price of today', q.id) },
  orderNew(s, who, a) {
    only(who, 'seller', 'showroom'); const q = s.quotes.find(x => x.id === a.id)!; need(q?.status === 'sent', q?.status === 'boss' ? 'The discount is not agreed yet.' : 'This proforma is not open.'); need(!expired(s, q), 'The proforma has ended. Renew it first.'); ours(who, q.by)
    const place = words(a.place, 4, 'Write where the goods must go.'); need(Number.isFinite(a.want) && dayKey(a.want) >= s.day && a.want < s.now + 180 * DAY, 'Choose the day of delivery.'); need(['Bank transfer', 'Credit'].includes(a.pay), 'Choose how it is paid.')
    let ref: string | undefined
    if (a.pay === 'Credit') trust(s, q.customer, q.total)
    else { ref = words(a.ref, 4, 'Write the bank reference from the customer.').toUpperCase(); need(!s.orders.some(o => o.ref === ref && o.status !== 'stopped') && !s.money.some(m => m.ref === ref), 'This number was already used.') }
    const k = id(s, 'SO'); q.status = 'won'; s.orders.unshift({ id: k, at: s.now, by: who, quote: q.id, customer: q.customer, phone: q.phone, place, want: a.want, pay: a.pay, ref, ok: a.pay === 'Credit' ? s.now : undefined, lines: q.lines.map(l => ({ ...l, got: 0 })), disc: q.disc, total: q.total, billed: 0, status: 'open' }); log(s, who, `Sent request ${k} to the warehouse`, k)
  },
  orderPaid(s, who, a) { only(who, 'fin_trading'); const o = s.orders.find(x => x.id === a.id)!; need(o?.status === 'open' && !o.ok, 'This order does not wait for money.'); o.ok = s.now; book(s, 'trading', o.id, `Paid before delivery by ${o.customer}`, [[1010, o.total], [2220, -o.total]]); s.money.push({ at: s.now, div: 'trading', dir: 'in', amount: o.total, text: `Paid by ${o.customer}`, ref: o.ref! }); log(s, who, `Found the money of ${o.customer}`, o.id) },
  orderStop(s, who, a) { only(who, 'seller', 'showroom'); const o = s.orders.find(x => x.id === a.id)!; need(o?.status === 'open', 'This order is closed.'); ours(who, o.by); need(!s.trips.some(t => t.order === o.id && t.status !== 'done'), 'Goods of this order are picked or on the road.'); o.why = words(a.why, 4, 'Write why.'); o.status = 'stopped'; if (o.ok && o.pay !== 'Credit' && o.total > o.billed) o.back = { amount: o.total - o.billed }; log(s, who, 'Stopped the order', o.id) },
  orderBack(s, who, a) {
    only(who, 'fin_trading'); const o = s.orders.find(x => x.id === a.id)!; need(o?.back && !o.back.paid, 'Nothing has to be paid back here.'); const ref = words(a.ref, 4, 'Write the bank reference.').toUpperCase(), n = o.back!.amount; need(!s.money.some(m => m.ref === ref), 'This number was already used.'); need(bal(s, 'trading', '1010') >= n, 'Not enough money in the bank.')
    o.back!.paid = s.now; o.back!.ref = ref; book(s, 'trading', o.id, `Paid back to ${o.customer}`, [[2220, n], [1010, -n]]); s.money.push({ at: s.now, div: 'trading', dir: 'out', amount: n, text: `Paid back to ${o.customer}, ${o.id}`, ref }); log(s, who, `Paid back ${birr(n)} to ${o.customer}`, o.id)
  },
  /* ---------- Goods that come back after the delivery ---------- */
  backIn(s, who, a) {
    only(who, 'store'); const t = s.trips.find(x => x.id === a.id)!; need(t?.status === 'done', 'Only delivered goods can come back.'); need(s.now - t.gotAt! <= RETURN_DAYS * DAY, `Goods can come back within ${RETURN_DAYS} days.`); const o = s.orders.find(x => x.id === t.order)!; need(Array.isArray(a.rows) && a.rows.length === t.lines.length, 'Write a number for every item.'); const why = words(a.why, 4, 'Write why it came back.')
    const L = t.lines.map((l, i) => { const n = a.rows[i], can = l.got! - (l.back || 0); need(Number.isInteger(n) && n >= 0 && n <= can, `At most ${num(can)} of ${sku(s, l.sku).name} can come back.`); return { l, n } }).filter(x => x.n > 0); need(L.length, 'Write what came back.')
    const k = id(s, 'RT'), v = goods(s); for (const { l, n } of L) { shelf(s, who, l.sku, n, k, `Back from ${o.customer}`, l.lot); l.back = (l.back || 0) + n } const up = goods(s) - v; book(s, 'trading', k, `Goods back from ${o.customer}`, [[1200, up], [5000, -up]])
    const total = Math.min(o.billed - s.backs.filter(b => b.order === o.id).reduce((n, b) => n + b.total, 0), sum(L.map(({ l, n }) => ({ sku: l.sku, qty: n, price: o.lines.find(x => x.sku === l.sku)!.price })), o.disc).total)
    s.backs.unshift({ id: k, at: s.now, trip: t.id, order: o.id, customer: o.customer, lines: L.map(({ l, n }) => ({ sku: l.sku, qty: n })), total, why, status: 'in' }); log(s, who, `Took back goods from ${o.customer}, ${k}`, o.id)
  },
  backPay(s, who, a) {
    only(who, 'fin_trading'); const b = s.backs.find(x => x.id === a.id)!; need(b?.status === 'in', 'This return was already credited.'); const o = s.orders.find(x => x.id === b.order)!, inv = s.invoices.find(v => v.ref === b.trip && v.kind === 'invoice'); need(!inv || inv.status === 'registered', 'Register the invoice first.')
    const c = s.customers.find(x => x.name === b.customer), acc = o.pay === 'Credit' ? Math.min(c?.balance || 0, b.total) : 0, pay = b.total - acc, w = splitVat(b.total); need(bal(s, 'trading', '1010') >= pay, 'Not enough money in the bank.')
    if (c) { c.balance -= acc; if (!c.balance) c.late = 0 } book(s, 'trading', b.id, `Credit note to ${b.customer}`, [[4000, w.net], [2100, w.vat], [1100, -acc], [1010, -pay]]); if (pay) s.money.push({ at: s.now, div: 'trading', dir: 'out', amount: pay, text: `Paid back to ${b.customer}, ${b.id}`, ref: b.id })
    b.status = 'credited'; invoice(s, 'trading', 'credit', b.customer, `Goods back, ${b.why}`, b.total, w.vat, b.id, inv?.id); log(s, who, `Credit note of ${birr(b.total)} to ${b.customer}`, o.id)
  },
  /* ---------- Items, prices and customers ---------- */
  skuNew(s, who, a) { only(who, 'stock'); const c = newItem(s, a); log(s, who, `Added item ${sku(s, c).name}`, c) },
  skuLoad(s, who, a) { only(who, 'stock'); const L = many(a).map(r => newItem(s, r)); log(s, who, `Added ${L.length} items from a file`, 'Items') },
  usdSet(s, who, a) { only(who, 'importer'); const k = s.skus.find(x => x.id === a.sku)!; need(k, 'Choose an item.'); need(Number.isFinite(a.usd) && a.usd > 0 && a.usd <= 1e5, 'Write the price of the supplier in dollars.'); k.usd = +a.usd.toFixed(3); log(s, who, `Supplier price of ${k.name} is ${k.usd} dollars`, k.id) },
  priceSet(s, who, a) { only(who, 'md_trading'); const was = newPrice(s, a), k = sku(s, a.sku); log(s, who, `Price of ${k.name} from ${birr(was)} to ${birr(k.price)}`, k.id) },
  priceLoad(s, who, a) { only(who, 'md_trading'); const L = many(a); for (const r of L) newPrice(s, r); log(s, who, `Set ${L.length} prices from a file`, 'Prices') },
  groupSet(s, who, a) { only(who, 'md_trading'); need(GROUPS.includes(a.group) && a.group !== 'Retail', 'Choose a price group.'); need(Number.isFinite(a.less) && a.less >= 0 && a.less <= DISC_TOP && Number.isInteger(a.less * 2), 'Write a discount in steps of a half percent.'); const was = s.control.price[a.group] || 0; s.control.price[a.group] = a.less; log(s, who, `${a.group} price group from ${was}% to ${a.less}% below the list`, 'Prices') },
  custNew(s, who, a) { only(who, 'seller', 'showroom'); need(String(a.phone || '').trim(), 'Write a phone number with ten digits.'); const n = newCustomer(s, a); log(s, who, `Registered customer ${n}`, 'Customers') },
  custLoad(s, who, a) { only(who, 'fin_trading'); const L = many(a).map(r => newCustomer(s, r)); log(s, who, `Registered ${L.length} customers from a file`, 'Customers') },
  custSet(s, who, a) {
    const c = s.customers.find(x => x.id === a.id)!; need(c, 'Choose a customer.')
    if (a.group !== undefined) { only(who, 'md_trading'); need(GROUPS.includes(a.group), 'Choose a price group.'); c.group = a.group; log(s, who, `${c.name} is now in the ${a.group} price group`, c.id); return }
    only(who, 'fin_trading'); need(Number.isInteger(a.limit) && a.limit >= 0 && a.limit <= 100_000_000, 'Write the credit limit as a whole number.'); const was = c.limit; c.limit = a.limit; log(s, who, `Credit limit of ${c.name} from ${birr(was)} to ${birr(a.limit)}`, c.id)
  },
  pick(s, who, a) {
    only(who, 'store'); const o = s.orders.find(x => x.id === a.id)!; need(o?.status === 'open', 'This order is closed.'); need(o.ok, 'The money is not confirmed yet.'); need(!s.trips.some(t => t.order === o.id && t.status === 'picked'), 'The picked goods must be loaded first.')
    const R = a.rows; need(Array.isArray(R) && R.length <= 80, 'Write what you picked.'); const rows = R.filter((r: any) => r?.qty !== 0); need(rows.length, 'Write what you picked.'); const by: Record<string, number> = {}, lots: Record<string, Set<string>> = {}
    for (const r of rows) {
      need(o.lines.some(l => l.sku === r?.sku), 'This item is not in the order.'); posInt(r.qty, 'Quantity'); by[r.sku] = (by[r.sku] || 0) + r.qty
      if (s.lots.some(l => l.sku === r.sku)) { const l = s.lots.find(x => x.sku === r.sku && x.lot === r.lot)!; need(l, 'Choose the lot of the tiles.'); const m = rows.filter((x: any) => x.sku === r.sku && x.lot === r.lot).reduce((n: number, x: any) => n + x.qty, 0); need(l.qty - picked(s, r.sku, l.lot) >= m, `Lot ${l.lot} has only ${num(l.qty - picked(s, r.sku, l.lot))}.`); (lots[r.sku] ||= new Set(s.trips.filter(t => t.order === o.id).flatMap(t => t.lines.filter(x => x.sku === r.sku && x.lot).map(x => x.lot!)))).add(l.lot) }
    }
    for (const [k, n] of Object.entries(by)) { need(n <= owed(s, o, k), `Only ${num(owed(s, o, k))} of ${sku(s, k).name} are still open.`); need(sku(s, k).stock.wh - picked(s, k) >= n, `The warehouse has only ${num(sku(s, k).stock.wh - picked(s, k))} of ${sku(s, k).name}.`) }
    const mix = Object.values(lots).some(x => x.size > 1); need(!mix || a.mix === true, 'Two lots can differ in colour. Ask the customer first.')
    const k = id(s, 'DN'); s.trips.unshift({ id: k, order: o.id, at: s.now, status: 'picked', mix: mix || undefined, lines: rows.map((r: any) => ({ sku: r.sku, qty: r.qty, lot: s.lots.some(l => l.sku === r.sku) ? r.lot : undefined })) }); log(s, who, `Picked the goods, delivery note ${k}`, o.id)
  },
  tripSend(s, who, a) {
    only(who, 'dispatch'); const t = s.trips.find(x => x.id === a.id)!; need(t?.status === 'picked', 'This delivery has already left.'); need(a.checked === true, 'Count the goods at the gate first.'); const o = s.orders.find(x => x.id === t.order)!, car = TRUCKS.find(x => x.id === a.truck); need(car || a.truck === OWN, 'Choose a truck.')
    if (car) { need(!onRoad(s, car.id), `${car.id} is still on the road.`); need(kgOf(s, t.lines) <= car.kg, `${car.id} carries at most ${num(car.kg)} kg.`) }
    t.driver = words(a.driver, 3, car ? 'Write the name of the driver.' : 'Write the plate number of the car.'); for (const l of t.lines) shelf(s, who, l.sku, -l.qty, t.id, `To ${o.customer}`, l.lot); t.truck = a.truck; t.status = 'road'; t.sentAt = s.now; log(s, who, `${a.truck} left with ${t.id}`, o.id)
  },
  tripDone(s, who, a) {
    only(who, 'dispatch'); const t = s.trips.find(x => x.id === a.id)!; need(t?.status === 'road', 'This delivery is not on the road.'); const o = s.orders.find(x => x.id === t.order)!; need(Array.isArray(a.broken) && a.broken.length === t.lines.length, 'Check the broken count.')
    const receiver = words(a.receiver, 3, 'Write who received the goods.'), slip = words(a.slip, 3, 'Write the number of the signed slip.').toUpperCase(); need(!s.trips.some(x => x.slip === slip), 'This number was already used.')
    t.lines.forEach((l, i) => { const b = a.broken[i]; need(Number.isInteger(b) && b >= 0 && b <= l.qty, 'Check the broken count.'); l.broken = b; l.got = l.qty - b })
    const v = goods(s), lost = t.lines.reduce((n, l) => n + l.broken! * sku(s, l.sku).cost, 0); for (const l of t.lines) o.lines.find(x => x.sku === l.sku)!.got += l.got!
    Object.assign(t, { status: 'done', gotAt: s.now, receiver, slip }); const down = v - goods(s), full = o.lines.every(l => l.got === l.qty), rest = o.total - o.billed
    const pay = full ? rest : Math.min(rest, sum(t.lines.map(l => ({ sku: l.sku, qty: l.got!, price: o.lines.find(x => x.sku === l.sku)!.price })), o.disc).total)
    book(s, 'trading', t.id, `Goods delivered to ${o.customer}`, [[5010, lost], [5000, down - lost], [1200, -down]])
    if (pay > 0) { const w = splitVat(pay), c = s.customers.find(x => x.name === o.customer); book(s, 'trading', t.id, `Sale to ${o.customer}`, [[o.pay === 'Credit' ? 1100 : 2220, pay], [4000, -w.net], [2100, -w.vat]]); if (o.pay === 'Credit') c!.balance += pay; o.billed += pay; invoice(s, 'trading', 'invoice', o.customer, `Order ${o.id}, delivery ${t.id}`, pay, w.vat, t.id) }
    if (full) o.status = 'done'; const n = t.lines.reduce((x, l) => x + l.broken!, 0); log(s, who, `Delivered ${t.id}${n ? `, ${n} broken` : ''}`, o.id)
  },
  /* ---------- Inventory control ---------- */
  countAsk(s, who, a) { only(who, 'stock'); const R = a.rows; need(Array.isArray(R) && R.length > 0 && R.length <= 10 && new Set(R).size === R.length, 'Choose between 1 and 10 items.'); for (const k of R) { need(s.skus.some(x => x.id === k), 'Choose an item.'); need(!s.counts.some(c => c.status !== 'closed' && c.rows.some(r => r.sku === k)), `${sku(s, k).name} is already being counted.`) } const k = id(s, 'CT'); s.counts.unshift({ id: k, at: s.now, rows: R.map((x: string) => ({ sku: x })), status: 'asked' }); log(s, who, `Asked for count ${k}`, k) },
  countDo(s, who, a) { only(who, 'store'); const c = s.counts.find(x => x.id === a.id)!; need(c?.status === 'asked', 'This count is finished.'); need(Array.isArray(a.rows) && a.rows.length === c.rows.length && a.rows.every((n: any) => Number.isInteger(n) && n >= 0), 'Write a number for every item.'); c.rows.forEach((r, i) => { r.sys = sku(s, r.sku).stock.wh; r.got = a.rows[i]; s.counted[r.sku] = s.now }); c.status = 'counted'; c.done = s.now; log(s, who, `Counted ${c.id}`, c.id) },
  countOk(s, who, a) {
    only(who, 'stock'); const c = s.counts.find(x => x.id === a.id)!; need(c?.status === 'counted', 'This count is not ready.'); const off = c.rows.filter(r => r.got !== r.sys); if (off.length) c.note = words(a.note, 4, 'Write the reason for the difference.')
    for (const r of off) { const k = sku(s, r.sku), d = r.got! - r.sys!, v = Math.abs(d) * k.cost; if (v > COUNT_MAX) { raise(s, who, 'stock_adjust', 'trading', `Count difference, ${k.name}`, c.note!, v, { sku: r.sku, loc: 'wh', qty: d }, [[k.name, `${d < 0 ? 'minus' : 'plus'} ${num(Math.abs(d))} ${k.unit}`], ['Location', 'Main warehouse']]); continue } const g = goods(s); shelf(s, who, r.sku, d, c.id, 'Count difference'); const lost = g - goods(s); book(s, 'trading', c.id, `Count difference, ${k.name}`, [[5010, lost], [1200, -lost]]) }
    c.status = 'closed'; log(s, who, `Closed count ${c.id}`, c.id)
  },
  lotSet(s, who, a) { only(who, 'stock', 'store'); const l = s.lots.find(x => x.lot === a.lot)!; need(l, 'Not found.'); l.shade = words(a.shade, 1, 'Write the colour mark from the box.').toUpperCase(); l.cal = words(a.cal, 1, 'Write the size mark from the box.').toUpperCase(); l.bin = words(a.bin, 1, 'Write the place in the warehouse.').toUpperCase(); log(s, who, `Wrote the marks of lot ${l.lot}`, l.lot) },
  reorder(s, who, a) { only(who, 'stock'); const k = s.skus.find(x => x.id === a.sku)!; need(k, 'Choose an item.'); posInt(a.qty, 'Quantity'); const title = `Order ${k.name}`; need(!s.tasks.some(t => t.from === who && t.title === title && t.status !== 'closed'), 'The Import Officer already has this one.'); const n = id(s, 'IN'); s.tasks.unshift({ id: n, from: who, to: 'importer', title, text: `${num(a.qty)} ${k.unit}`, due: s.now + 3 * DAY, at: s.now, status: 'sent' }); log(s, who, `Asked the Import Officer to order ${k.name}`, n) },
  /* ---------- The gym floor ---------- */
  round(s, who, a) {
    only(who, 'attendant'); need(!s.rounds[0] || s.now - s.rounds[0].at > 20 * 60e3, 'The last round was less than 20 minutes ago.'); need(Number.isInteger(a.sauna) && a.sauna >= 10 && a.sauna <= 120, 'Read the sauna temperature again.'); need(Number.isInteger(a.steam) && a.steam >= 10 && a.steam <= 70, 'Read the steam room temperature again.'); need(Array.isArray(a.ok) && a.ok.every((x: any) => ROUND_OK.includes(x)), 'Unknown point.')
    const k = id(s, 'RD'); s.rounds.unshift({ id: k, at: s.now, sauna: a.sauna, steam: a.steam, ok: [...new Set(a.ok as string[])] }); log(s, who, 'Finished a round', k)
  },
  faultNew(s, who, a) { only(who, 'attendant', 'trainer', 'reception', 'therapist', 'bath', 'sup_fitness'); const what = words(a.what, 4, 'Write what is wrong.'), place = words(a.place, 3, 'Write where it is.'), k = id(s, 'FT'); s.faults.unshift({ id: k, at: s.now, what, place, by: who }); log(s, who, `Reported: ${what}`, k) },
  faultFix(s, who, a) { only(who, 'sup_fitness'); const f = s.faults.find(x => x.id === a.id)!; need(f && !f.fixed, 'This one is already solved.'); f.how = words(a.how, 4, 'Write how it was solved.'); f.fixed = s.now; log(s, who, `Solved: ${f.what}`, f.id) },
towels(s, who, a) { only(who, 'attendant'); posInt(a.qty, 'Quantity'); need(a.qty <= 300, 'That is too much.'); const x = s.supplies.find(v => v.id === 'towel')!; x.left += a.qty; log(s, who, `Added ${num(a.qty)} clean towels`, x.id) },
  /* ---------- Equipment ---------- */
  assetNew(s, who, a) {
    const p = s.papers.find(x => x.id === a.bill)!; books(who, p?.div); need(p.acc === '1500' && unlabelled(s).includes(p), 'This bill already has its labels.'); need(ready(p), 'This large bill is not agreed yet.')
    const n = a.pieces ?? 1, name = words(a.name, 3, 'Write what it is.'), place = words(a.place, 3, 'Write where it stands.'), keeper = words(a.keeper, 3, 'Write who looks after it.'); need(Number.isInteger(n) && n > 0 && n <= 40, 'Between 1 and 40 pieces.'); need(typeof a.kind === 'string' && Object.keys(KINDS).includes(a.kind), 'Choose the kind.'); need(Number.isInteger(a.life) && a.life >= 12 && a.life <= 480, 'It stays between 1 and 40 years.')
    const one = Math.floor(p.net / n); let first = ''
    for (let i = 0; i < n; i++) { const k = id(s, 'FA'); first ||= k; s.assets.push({ id: k, div: p.div, name: n > 1 ? `${name}, number ${i + 1}` : name, kind: a.kind, place, keeper, bought: p.at, cost: i ? one : p.net - one * (n - 1), life: a.life, worn: 0, status: 'use', seen: s.now, seenBy: who, bill: p.id }) }
    log(s, who, `Gave ${n} ${n === 1 ? 'label' : 'labels'} for ${name}`, first)
  },
  /* Once a month and once per company. */
  depRun(s, who, a) {
    books(who, a.div); const d = a.div as Div, month = s.day.slice(0, 7); need(!ranFor(s, d), 'The wear of this month is already written.'); const L = ofDiv(s, d), total = L.reduce((n, x) => n + wearNow(x, s.now), 0); need(total > 0, 'Nothing loses value this month.')
    for (const x of L) x.worn += wearNow(x, s.now); s.deps.unshift({ div: d, month, amount: total, at: s.now, by: who }); const k = id(s, 'WE'); book(s, d, k, `Wear of equipment, ${month}`, [[5300, total], [1510, -total]]); log(s, who, `Wrote the wear of ${month}, ${birr(total)}`, k)
  },
  assetSet(s, who, a) {
    const x = s.assets.find(v => v.id === a.id)!; need(x && gear(who, x.div), 'Only the people who keep the books of this company can do this.'); need(x.status === 'use' || x.status === 'repair', 'This one is leaving or already gone.'); need(['use', 'repair'].includes(a.status), 'Choose the state.')
    const place = words(a.place, 3, 'Write where it stands.'), keeper = words(a.keeper, 3, 'Write who looks after it.'), note = a.status === 'repair' ? words(a.note, 4, 'Write what is broken.') : String(a.note || '').trim().slice(0, 120), was = x.place
    Object.assign(x, { place, keeper, status: a.status, note: note || undefined }); log(s, who, place !== was ? `Moved ${x.name} from ${was} to ${place}` : `Changed the card of ${x.name}`, x.id)
  },
  assetSeen(s, who, a) { const x = s.assets.find(v => v.id === a.id)!; need(x && gear(who, x.div), 'Only the people who keep the books of this company can do this.'); need(here(x), 'This one already left the company.'); x.seen = s.now; x.seenBy = who; log(s, who, `Saw ${x.name} at ${x.place}`, x.id) },
  assetOut(s, who, a) {
    const x = s.assets.find(v => v.id === a.id)!; need(x && (who === FIN[x.div] || who === 'acct_' + x.div), 'Only the accountant or finance head of this company can do this.'); need(x.status === 'use' || x.status === 'repair', 'This one is leaving or already gone.'); const sold = a.how === 'sold'; need(sold || a.how === 'gone', 'Choose how it leaves.')
    const price = sold ? a.price : 0, to = sold ? words(a.to, 3, 'Write who buys it.') : '', why = words(a.why, 5, 'Write why it leaves.'); if (sold) { posInt(price, 'The price'); need(price <= 500_000_000, 'That amount is too large.') }
    x.status = 'asked'; raise(s, who, 'asset_out', x.div, sold ? `Sell ${x.name}` : `Take ${x.name} off the list`, why, Math.max(price, worth(x)), { asset: x.id, price, to }, [['Equipment', `${x.id}, ${x.name}`], ['Paid when it was bought', birr(x.cost)], ['Worth in the books', birr(worth(x))], ...(sold ? [['Buyer', to], ['Price before VAT', birr(price)], [price >= worth(x) ? 'Gain' : 'Loss', birr(Math.abs(price - worth(x)))]] as [string, string][] : [['Loss', birr(worth(x))]] as [string, string][])])
  },
  /* ---------- Days off ---------- */
  leaveAsk(s, who, a) {
    const p = a.who ? person(s, a.who)! : meIn(s, who)!; need(p, 'Choose a person.'); need(p.role === who || who === 'hr', 'You can ask only for yourself.'); const K = typeof a.kind === 'string' && Object.keys(LEAVES).includes(a.kind) ? LEAVES[a.kind] : undefined; if (!K) throw new RuleError('Choose the kind of leave.')
    need(okDay(a.from) && okDay(a.to) && a.from <= a.to, 'The last day comes after the first day.'); const early = a.kind === 'sick' ? -30 : who === 'hr' ? -30 : 0; need(a.from >= next(s.day, early), a.kind === 'sick' ? 'Sick days can be written up to 30 days back.' : 'Choose a day from today on.'); need(a.from <= next(s.day, 365) && a.to <= next(a.from, 200), 'That is too far away.')
    const n = count(a.kind, a.from, a.to); need(n > 0, 'These days are free anyway.'); if (K.max) need(n <= K.max, `${K.name}: at most ${K.max} days ${K.per}.`)
    const hit = s.leaves.find(l => l.who === p.id && live(l) && l.from <= a.to && l.to >= a.from); need(!hit, `These days cross ${hit?.id}, which is already written.`)
    if (a.kind === 'annual') { const b = balance(s, p); need(b.all > 0, 'Annual leave begins after one year of work.'); need(n <= b.left, `Only ${Math.max(0, b.left)} days of annual leave are left.`) }
    if (a.kind === 'sick') need(sickUsed(s, p.id, a.to) + n <= K.max, 'More than 180 sick days in 12 months. Speak with HR.')
    const note = String(a.note || '').trim().slice(0, 120); need(!['family', 'unpaid'].includes(a.kind) || note.length > 3, 'Write a short reason.')
    const l: State['leaves'][0] = { id: id(s, 'LV'), who: p.id, kind: a.kind, from: a.from, to: a.to, days: n, note, at: s.now, by: who, status: 'waiting' }; s.leaves.unshift(l)
    /* Nobody stands above the Chief Executive Officer, so these days are only written down. */
    if (!decider(p)) Object.assign(l, { status: 'yes', done: s.now, doneBy: who }); log(s, who, `Asked for ${n} ${n === 1 ? 'day' : 'days'} off${p.role === who ? '' : ` for ${p.name}`}`, l.id)
  },
  leaveSay(s, who, a) {
    const l = s.leaves.find(x => x.id === a.id)!; need(l, 'Not found.'); need(l.status === 'waiting', 'This was already answered.'); need(maySay(s, l, who), 'This does not wait for you.'); const p = person(s, l.who)!, answer = a.yes ? String(a.note || '').trim().slice(0, 120) : words(a.note, 4, 'Write why, so the person can plan again.')
    Object.assign(l, { status: a.yes ? 'yes' : 'no', done: s.now, doneBy: who, answer: answer || undefined }); log(s, who, `${a.yes ? 'Agreed to' : 'Said no to'} the days off of ${p.name}`, l.id)
  },
  leaveBack(s, who, a) { const l = s.leaves.find(x => x.id === a.id)!; need(l, 'Not found.'); need(person(s, l.who)?.role === who || who === 'hr', 'Only the person or HR can take this back.'); need(l.status === 'waiting' || (l.status === 'yes' && l.from > s.day), 'These days already began.'); l.status = 'gone'; log(s, who, `Took back ${l.id}`, l.id) },
  /* ---------- Papers and photos ---------- */
  fileAdd(s, who, a) {
    need(typeof a.ref === 'string' && mayFile(s, who, a.ref), 'You cannot add a file here.'); const name = String(a.name || '').replace(/[\\/<>:"|?*\u0000-\u001f]/g, ' ').trim().slice(0, 80); need(name, 'The file needs a name.'); need(Object.keys(TYPES).includes(a.type), 'Only photos and PDF files.'); need(Number.isInteger(a.size) && a.size > 0 && a.size <= MAX, `This file is too large. At most ${Math.round(MAX / 1000)} KB.`); need(/^[0-9a-f]{32}$/.test(a.key) && !s.files.some(f => f.key === a.key), 'Try again.')
    need(filesOf(s, a.ref).length < PER, `At most ${PER} files on one paper.`); need(s.files.length < DAILY, 'The demonstration keeps no more files. Remove old ones first.')
    s.files.unshift({ id: id(s, 'FL'), key: a.key, ref: a.ref, name, type: a.type, size: a.size, at: s.now, by: who }); log(s, who, `Added a file to ${a.ref}`, a.ref)
  },
  fileDel(s, who, a) { const f = s.files.find(x => x.id === a.id)!; need(f, 'Not found.'); need(f.by === who, 'Only the person who added it can remove it.'); need(!settled(s, f.ref), 'Somebody already agreed. The files stay with the paper.'); s.files = s.files.filter(x => x !== f); log(s, who, `Removed a file from ${f.ref}`, f.ref) },
  /* ---------- The code of the factory on the box ---------- */
  eanSet(s, who, a) { only(who, 'stock', 'store'); const k = s.skus.find(x => x.id === a.sku)!; need(k, 'Choose an item.'); const e = String(a.ean || '').trim(), v = /^\d{12}$/.test(e) ? '0' + e : e; if (!v) { k.ean = undefined; log(s, who, `Removed the box code of ${k.name}`, k.id); return } need(isEan(v), 'These numbers are not a complete box code. Scan it again.'); const o = s.skus.find(x => x.ean === v && x !== k); need(!o, `This code already belongs to ${o?.name}.`); k.ean = v; log(s, who, `Learned the box code of ${k.name}`, k.id) },
}

/* Holds that passed 48 hours free the home again. */
export function tick(s: State, now: number): State {
  s.now = Math.max(now, s.now); roll(s, dayKey(s.now))
  for (const u of s.units) if (u.status === 'held' && u.until && u.until < s.now && !s.receipts.some(r => r.unit === u.id && r.status === 'sent')) Object.assign(u, { status: 'available', buyer: undefined, source: undefined, until: undefined, disc: 0 })
  return s
}
export function act(prev: State, who: RoleId, a: Act, now = Date.now()): State {
  const s = tick(JSON.parse(JSON.stringify(prev)) as State, now)
  const h = Object.prototype.hasOwnProperty.call(H, a.t) ? H[a.t] : undefined; if (!h) throw new RuleError('Unknown action.')
  need(!doorShut(s, who, a.t), 'Your access to this work was taken away. Ask the head of your company.')
  h(s, who, a)
  return s
}
