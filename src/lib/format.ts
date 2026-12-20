import type { Lang } from '../i18n/types'

export const formatPrice = (n: number, lang: Lang = 'ua') =>
  `${new Intl.NumberFormat(lang === 'ua' ? 'uk-UA' : 'en-GB', { maximumFractionDigits: 0 }).format(Math.round(n))} ₴`
