import type { Lead, RoleId, State } from './types'
import { dayKey, PLANS } from './rules'

/* Requests from the public website. A visitor has no account, so everything typed there is checked here, in the browser and again on the server. */
export const LEAD: Record<Lead['kind'], { name: string; to: string; desk: RoleId[]; see: RoleId[] }> = {
  quote: { name: 'Quotation request', to: '/orders?tab=web', desk: ['seller', 'showroom'], see: ['seller', 'showroom', 'md_trading', 'ceo', 'coo'] },
  home: { name: 'Home enquiry', to: '/units?web=1', desk: ['agent', 'sales_head'], see: ['agent', 'sales_head', 'md_construction', 'ceo', 'coo'] },
  gym: { name: 'Gym registration', to: '/members?web=1', desk: ['reception'], see: ['reception', 'sup_fitness', 'md_fitness', 'ceo', 'coo'] },
}
export const FLOORS: [string, string][] = [['any', 'Any floor'], ['low', 'Floors 11 to 16'], ['mid', 'Floors 17 to 22'], ['high', 'Floors 23 to 27']]
export const waitingWeb = (s: State, who: RoleId) => s.leads.filter(l => l.status === 'new' && LEAD[l.kind].desk.includes(who))
const DAY_MAX = 60, PHONE_MAX = 3
export class WebError extends Error {}
const need = (ok: any, msg: string) => { if (!ok) throw new WebError(msg) }
const txt = (v: any, n: number) => String(typeof v === 'string' ? v : '').replace(/\s+/g, ' ').trim().slice(0, n)
export function enquire(old: State, a: any, now: number): State {
  need(a && typeof a === 'object' && !a.website, 'This could not be sent.') // people never see the field called website, only machines fill it in
  const kind = a.kind as Lead['kind']; need(typeof kind === 'string' && Object.keys(LEAD).includes(kind), 'This could not be sent.')
  const name = txt(a.name, 80), phone = txt(a.phone, 20).replace(/\s/g, '').replace(/^\+251/, '0'); need(name.length >= 3, 'Write your full name.'); need(/^0[79]\d{8}$/.test(phone), 'Write a phone number with ten digits.')
  const day = old.leads.filter(l => dayKey(l.at) === dayKey(now)); need(day.length < DAY_MAX, 'Many requests came today. Please call us.'); need(day.filter(l => l.phone === phone).length < PHONE_MAX, 'We already have your requests from today. We will call you.')
  const s = structuredClone(old), l: Lead = { id: `WEB ${++s.seq}`, at: now, kind, name, phone, note: txt(a.note, 300) || undefined, status: 'new' }
  if (kind === 'quote') {
    need(Array.isArray(a.lines) && a.lines.length > 0 && a.lines.length <= 30, 'Choose at least one product.'); need(new Set(a.lines.map((x: any) => x?.sku)).size === a.lines.length, 'Write each product once.')
    l.lines = a.lines.map((x: any) => { need(s.skus.some(k => k.id === x?.sku), 'Choose a product from the list.'); need(Number.isInteger(x.qty) && x.qty > 0 && x.qty <= 100_000, 'Write a quantity between 1 and 100,000.'); return { sku: x.sku, qty: x.qty } })
  }
  if (kind === 'home') { need([1, 2, 3].includes(a.beds), 'Choose the number of bedrooms.'); need(FLOORS.some(f => f[0] === a.floor), 'Choose a floor.'); l.beds = a.beds; l.floor = a.floor; l.visit = !!a.visit }
  if (kind === 'gym') { need(typeof a.plan === 'string' && Object.keys(PLANS).includes(a.plan), 'Choose a plan.'); l.plan = a.plan }
  s.leads.unshift(l); return s
}
