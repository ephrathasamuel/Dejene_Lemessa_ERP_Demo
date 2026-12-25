/* Links are objects from the router, so they are included; our own components are functions and pass their texts on.
   React's own element maker, with one extra step: texts pass through t() when Amharic is on. */
import { Fragment, jsx as mk, jsxs as mks } from 'react/jsx-runtime'
import { getLang, t } from './t'
export type { JSX } from 'react/jsx-runtime'
export { Fragment }
const plain = (c: unknown) => typeof c === 'string' || typeof c === 'number'
const none = (c: unknown) => c === null || c === undefined || typeof c === 'boolean'
function kids(c: unknown): unknown {
  if (typeof c === 'string') return t(c)
  if (!Array.isArray(c)) return c
  /* A component that wraps its children, such as a tag, hands them on as a list inside the list. */
  if (c.some(x => Array.isArray(x) && x.some(y => typeof y === 'string'))) c = c.map(x => (Array.isArray(x) ? kids(x) : x))
  if (!(c as unknown[]).some(x => typeof x === 'string')) return c
  /* Neighbouring pieces such as {n} and " homes" are one sentence. Places in the list stay the same, so React keeps its keys. */
  const L = c as unknown[], out = [...L]
  for (let i = 0; i < out.length; i++) {
    if (!plain(out[i])) continue
    let j = i, all = ''; while (j < L.length && (plain(L[j]) || none(L[j]))) { if (plain(L[j])) { all += L[j]; out[j] = '' } j++ }
    out[i] = t(all); i = j
  }
  return out
}
const ATTR = ['title', 'placeholder', 'aria-label', 'label']
function props(type: unknown, p: any) {
  if (getLang() === 'en' || (typeof type === 'function' || (typeof type === 'symbol' && type !== (Fragment as unknown))) || p.translate === 'no') return p
  const n = { ...p }; if ('children' in p) n.children = kids(p.children)
  if (typeof type === 'string') for (const a of ATTR) if (typeof p[a] === 'string') n[a] = t(p[a])
  return n
}
export const jsx = (type: any, p: any, key?: any) => mk(type, props(type, p), key)
export const jsxs = (type: any, p: any, key?: any) => mks(type, props(type, p), key)
export const jsxDEV = (type: any, p: any, key?: any, many?: boolean) => (many ? jsxs : jsx)(type, p, key)
