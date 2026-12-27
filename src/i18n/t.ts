/* Amharic layer. The app is written in English; every text on screen passes through here. */
export type Lang = 'en' | 'am'
type Dict = { D: Record<string, string>; R: [RegExp, (m: string[], t: (x: string) => string) => string][] }
let lang: Lang = 'en', dict: Dict | null = null
const KEY = 'dl-group-lang', cache = new Map<string, string>()
export const miss = new Set<string>()
export const getLang = () => lang
export async function setLang(l: Lang) {
  if (l === 'am' && !dict) dict = await import('./am') as Dict
  lang = l; cache.clear(); document.documentElement.lang = l
  try { localStorage.setItem(KEY, l) } catch { /* this visit only */ }
}
export const savedLang = (): Lang => { try { return localStorage.getItem(KEY) === 'am' ? 'am' : 'en' } catch { return 'en' } }

const MON: Record<string, string> = { Jan: 'ጃንዋሪ', Feb: 'ፌብሩዋሪ', Mar: 'ማርች', Apr: 'ኤፕሪል', May: 'ሜይ', Jun: 'ጁን', Jul: 'ጁላይ', Aug: 'ኦገስት', Sep: 'ሴፕቴምበር', Oct: 'ኦክቶበር', Nov: 'ኖቬምበር', Dec: 'ዲሴምበር' }
const M = Object.keys(MON).join('|')
/* Parts that keep their value and only change shape: money, record numbers, dates, times, numbers. */
const TOKEN = new RegExp(`-?Br -?[\\d.,]*\\d[KMB]?|\\b(?:RQ|SH|TR|INV|RC|CN|IPC|CQ|IN|JE|PR|TX|BL|IP|IC|S|B|DR|BK|MR|TS|SR|TEST|FT|PC|BD|BI|BY|RD|CL|CD|FL|PF|SO|DN|CT|SL|PO|RFQ|WEB|HP|RT|FA|LV|WE|RP|DS)[ -][A-Z\\d-]*\\d[\\w-]*|\\bT[36]0 \\d+|\\b(?:PPR|UPVC|HDPE|ELB|TEE|WC|BAS|BTH|SUI|MIX|SHW|TIL|WPR)\\d+|\\b[A-E] \\d{2}\\b|\\b[AB]\\d\\b|\\b\\d{1,2} (?:${M})[a-z]*(?: \\d{4})?|\\b(?:M|E|FT|DP|CHG|SP)\\d{2,}|\\b\\d{1,2}[A-K]\\b|\\d[\\d,.:]*\\d%?|\\d%?`, 'g')
function shape(x: string) {
  const m = x.match(/^(-?)Br (-?)([\d.,]+)([KMB]?)$/)
  if (m) return `${m[1] || m[2]}${m[3]}${m[4] ? { K: ' ሺ', M: ' ሚሊዮን', B: ' ቢሊዮን' }[m[4]] : ''} ብር`
  return x.replace(new RegExp(`(${M})[a-z]*`), (_, a) => MON[a])
}
function one(x: string): string | null {
  const { D, R } = dict!
  if (D[x] !== undefined) return D[x]
  const tok: string[] = [], key = x.replace(TOKEN, m => { tok.push(shape(m)); return '#' })
  const fill = (p: string) => { let i = 0; return p.replace(/#(\d)?/g, (_, n) => (n ? tok[+n - 1] : tok[i++]) ?? '') }
  if (key === '#') return tok[0]
  if (tok.length && D[key] !== undefined) return fill(D[key])
  if (!/[A-Za-z]{2}/.test(key)) return fill(key)
  for (const [re, f] of R) { const m = x.match(re); if (m) return f(m, tr) }
  return null
}
function tr(x: string): string {
  const had = cache.get(x); if (had !== undefined) return had
  const core = x.trim(), pre = x.slice(0, x.indexOf(core)), post = x.slice(pre.length + core.length); if (!core) return x
  let y = one(core)
  if (y === null) { /* a joined text: translate the pieces that are known */
    const cut = core.match(/^(.+?[.?!])\s+(\S.*)$/s) || core.match(/^([^,]+)(, )(.+)$/s) || core.match(/^([^:]+)(: )(.+)$/s)
    if (cut) y = cut.length === 3 ? tr(cut[1]) + ' ' + tr(cut[2]) : tr(cut[1]) + (cut[2] === ', ' ? '፣ ' : '፦ ') + tr(cut[3])
    else { miss.add(core.replace(TOKEN, '#')); y = core.replace(TOKEN, shape) }
  }
  const out = pre + y + post; if (cache.size > 6000) cache.clear(); cache.set(x, out); return out
}
export const t = (x: string) => (lang === 'en' || !/[A-Za-z]/.test(x) ? x : tr(x))
if (typeof window !== 'undefined') (window as any).__miss = miss
