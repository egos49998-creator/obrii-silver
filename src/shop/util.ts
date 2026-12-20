import type { Product } from '../data/products'
import type { Lang } from '../i18n/types'

type T = (key: string, vars?: Record<string, string | number>) => string

export const FREE_SHIPPING_FROM = 3000
export const LAST_ORDER_KEY = 'obrii-last-order'

/** Plural with Intl rules: shop.pieces.{one|few|many|other} */
export function plural(t: T, lang: Lang, base: string, n: number) {
  const rule = new Intl.PluralRules(lang === 'ua' ? 'uk' : 'en').select(n)
  return t(`${base}.${rule}`, { n })
}

/** Default size for quick add: middle of the list (17 for rings, 45 cm for most chains). */
export const defaultSize = (p: Product) => (p.sizes ? p.sizes.values[Math.floor((p.sizes.values.length - 1) / 2)] : undefined)

export function sizeLabel(t: T, p: Product, size?: number) {
  if (!p.sizes || size == null) return ''
  return t(p.sizes.type === 'ring' ? 'shop.sizeRing' : 'shop.sizeLength', { v: String(size).replace('.', p.sizes.type === 'ring' ? ',' : '.') })
}

/* Phone: the field holds only the 9 national digits; +380 is a fixed prefix. */
export const UA_MOBILE = /^\+380(39|50|63|66|67|68|73|75|77|89|9[1-9])\d{7}$/

/** Extract up to 9 national digits from anything the user types or pastes. */
export function phoneDigits(raw: string) {
  let d = raw.replace(/\D/g, '')
  if (d.startsWith('380')) d = d.slice(3)
  else if (d.startsWith('80') && d.length > 9) d = d.slice(2)
  if (d.startsWith('0')) d = d.slice(1)
  return d.slice(0, 9)
}

/** "671234567" → "67 123 45 67" */
export function formatPhone(d: string) {
  const parts = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean)
  return parts.join(' ')
}
