import { useCallback, useEffect } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Dict, Lang, Localized } from './types'
import uaCommon from './ua/common'
import uaHome from './ua/home'
import uaShop from './ua/shop'
import enCommon from './en/common'
import enHome from './en/home'
import enShop from './en/shop'

export type { Lang, Localized } from './types'

/**
 * Namespaces: common (layout, motion, shared), home (landing sections), shop (catalog, product, cart, checkout).
 * Keys are dot paths: t('home.hero.scroll'), t('shop.cart.total').
 * Interpolation: t('shop.cart.items', { n: 3 }) with "{n}" in the string.
 */
const DICTS: Record<Lang, Dict> = {
  ua: { common: uaCommon, home: uaHome, shop: uaShop },
  en: { common: enCommon, home: enHome, shop: enShop },
}

interface LangState { lang: Lang; setLang: (l: Lang) => void }
export const useLangStore = create<LangState>()(
  persist((set) => ({ lang: 'ua', setLang: (lang) => set({ lang }) }), { name: 'obrii-lang' }),
)

function lookup(dict: Dict, key: string): string | undefined {
  let cur: string | Dict | undefined = dict
  for (const part of key.split('.')) {
    if (cur == null || typeof cur === 'string') return undefined
    cur = cur[part]
  }
  return typeof cur === 'string' ? cur : undefined
}

export function translate(lang: Lang, key: string, vars?: Record<string, string | number>) {
  let s = lookup(DICTS[lang], key) ?? lookup(DICTS.ua, key)
  if (s == null) {
    if (import.meta.env.DEV) console.warn(`[i18n] missing key: ${key}`)
    return key
  }
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v))
  return s
}

export function useT() {
  const lang = useLangStore((s) => s.lang)
  const setLang = useLangStore((s) => s.setLang)
  const t = useCallback((key: string, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang])
  const pick = useCallback((v: Localized) => v[lang] ?? v.ua, [lang])
  return { t, lang, setLang, pick }
}

/** Keeps <html lang> in sync. Mounted once in App. */
export function useHtmlLang() {
  const lang = useLangStore((s) => s.lang)
  useEffect(() => { document.documentElement.lang = lang === 'ua' ? 'uk' : 'en' }, [lang])
}
