import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { Moon, Sun } from 'lucide-react'
/* Light or dark. Follows the device until the person chooses. index.html sets it before the first paint. */
export type Mode = 'light' | 'dark'
const KEY = 'dl-group-theme', on = new Set<() => void>(), html = document.documentElement
const saved = (): Mode | null => { try { const m = localStorage.getItem(KEY); return m === 'dark' || m === 'light' ? m : null } catch { return null } }
export const mode = (): Mode => (html.dataset.theme === 'dark' ? 'dark' : 'light')
const paint = (m: Mode) => { if (m === mode()) return; html.dataset.theme = m; document.querySelector('meta[name=theme-color]')?.setAttribute('content', m === 'dark' ? '#111c21' : '#f3f7f6'); on.forEach(f => f()) }
const device = matchMedia('(prefers-color-scheme: dark)')
const restore = () => paint(saved() || (device.matches ? 'dark' : 'light'))
/* The browser takes a picture of the old page and melts it into the new one, so text, cards and the drawn scene change together. */
export function setMode(m: Mode) {
  try { localStorage.setItem(KEY, m) } catch { /* this visit only */ }
  const d = document as Document & { startViewTransition?: (f: () => void) => { finished: Promise<void> } }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return paint(m)
  if (!d.startViewTransition) { html.classList.add('fade'); paint(m); setTimeout(() => html.classList.remove('fade'), 450); return }
  html.classList.add('vt'); const n = ++turn; d.startViewTransition(() => flushSync(() => paint(m))).finished.catch(() => {}).finally(() => { if (n === turn) html.classList.remove('vt') })
}
let turn = 0
try { device.addEventListener('change', restore) } catch { /* older phones keep the first choice */ }
export const useMode = () => useSyncExternalStore(f => { on.add(f); return () => { on.delete(f) } }, mode)
export function ThemeSwitch() { const m = useMode(), next = m === 'dark' ? 'light' : 'dark'; return <button className="tool theme" onClick={() => setMode(next)} aria-label={next === 'dark' ? 'Use dark mode' : 'Use light mode'} title={next === 'dark' ? 'Use dark mode' : 'Use light mode'}><Sun size={18} /><Moon size={18} /></button> }
