import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { getLang, savedLang, setLang, type Lang } from './i18n/t'
const C = createContext<{ lang: Lang; set: (l: Lang) => void }>(null as any)
export function LangRoot({ children }: { children: ReactNode }) {
  const [lang, put] = useState<Lang>(getLang()), set = (l: Lang) => { void setLang(l).then(() => put(l)) }
  useEffect(() => { if (savedLang() === 'am') set('am') }, [])
  return <C.Provider value={{ lang, set }}>{children}</C.Provider>
}
export const useLang = () => useContext(C).lang
export function LangSwitch() { const { lang, set } = useContext(C); return <button className="lang" lang={lang === 'en' ? 'am' : 'en'} translate="no" onClick={() => set(lang === 'en' ? 'am' : 'en')}>{lang === 'en' ? 'አማርኛ' : 'English'}</button> }
