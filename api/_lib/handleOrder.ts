// CONTRACT — owner: shop agent. Pure order logic shared by the Vercel function (api/order.ts)
// and the Vite dev middleware (vite.config.ts).
// The only import from src/ is the product catalogue: pure data with a type-only import, so the server
// recomputes prices from the same source of truth the storefront renders.
// Reads TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID from env only. Without them → success in demo mode.
import { getProduct, type Product } from '../../src/data/products.js'

export interface OrderResult { status: number; body: Record<string, unknown> }

type Lang = 'ua' | 'en'
type Payment = 'cod' | 'card_demo'

interface OrderLine { product: Product; size?: number; qty: number; sum: number }
interface Order {
  id: string
  customer: { name: string; phone: string; city: string; branch: string; comment: string }
  payment: Payment
  lines: OrderLine[]
  total: number
  lang: Lang
}

export const MAX_LINES = 20
export const MAX_QTY = 9
export const FREE_SHIPPING_FROM = 3000
/** Ukrainian mobile numbers: +380 + operator code + 7 digits. */
export const UA_MOBILE = /^\+380(39|50|63|66|67|68|73|75|77|89|9[1-9])\d{7}$/

const LIMITS = { name: [2, 80], city: [2, 60], branch: [1, 80], comment: [0, 500] } as const

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
// strip control chars and collapse whitespace (keeps newlines in comment only)
const clean = (s: string, multiline = false) =>
  (multiline ? s.replace(/[^\S\n]+/g, ' ').replace(/\n{3,}/g, '\n\n') : s.replace(/\s+/g, ' '))
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '')
    .trim()

function fail(fields: string[], error = 'validation'): OrderResult {
  return { status: 400, body: { ok: false, error, fields } }
}

export function validate(payload: unknown): { order?: Omit<Order, 'id'>; errors: string[] } {
  const errors: string[] = []
  if (!isObj(payload)) return { errors: ['payload'] }

  const c = payload.customer
  const customer = { name: '', phone: '', city: '', branch: '', comment: '' }
  if (!isObj(c)) errors.push('customer')
  else {
    for (const key of ['name', 'city', 'branch', 'comment'] as const) {
      const raw = c[key]
      if (key === 'comment' && (raw === undefined || raw === null)) continue
      if (typeof raw !== 'string') { errors.push(key); continue }
      const v = clean(raw, key === 'comment')
      const [min, max] = LIMITS[key]
      if (v.length < min || v.length > max) { errors.push(key); continue }
      if (key === 'name' && !/\p{L}/u.test(v)) { errors.push(key); continue }
      customer[key] = v
    }
    const phone = typeof c.phone === 'string' ? c.phone.replace(/[\s()-]/g, '') : ''
    if (!UA_MOBILE.test(phone)) errors.push('phone')
    else customer.phone = phone
  }

  const payment = payload.payment
  if (payment !== 'cod' && payment !== 'card_demo') errors.push('payment')

  const lang: Lang = payload.lang === 'en' ? 'en' : 'ua'

  const lines: OrderLine[] = []
  const items = payload.items
  if (!Array.isArray(items) || items.length === 0 || items.length > MAX_LINES) errors.push('items')
  else {
    const seen = new Set<string>()
    items.forEach((it, i) => {
      if (!isObj(it) || typeof it.id !== 'string') return errors.push(`items.${i}`)
      const product = getProduct(it.id)
      if (!product) return errors.push(`items.${i}.id`)
      const qty = it.qty
      if (typeof qty !== 'number' || !Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) return errors.push(`items.${i}.qty`)
      let size: number | undefined
      if (product.sizes) {
        if (typeof it.size !== 'number' || !product.sizes.values.includes(it.size)) return errors.push(`items.${i}.size`)
        size = it.size
      } else if (it.size !== undefined && it.size !== null) return errors.push(`items.${i}.size`)
      const key = `${product.id}|${size ?? ''}`
      if (seen.has(key)) return errors.push(`items.${i}.duplicate`)
      seen.add(key)
      lines.push({ product, size, qty, sum: product.price * qty })
    })
  }

  if (errors.length) return { errors }
  const total = lines.reduce((s, l) => s + l.sum, 0)
  return { errors, order: { customer, payment: payment as Payment, lines, total, lang } }
}

const ID_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ' // no 0/O/1/I
export function makeOrderId(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', year: '2-digit', month: '2-digit', day: '2-digit' }).formatToParts(now)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00'
  const bytes = new Uint8Array(4)
  globalThis.crypto.getRandomValues(bytes)
  const tail = Array.from(bytes, (b) => ID_ALPHABET[b % ID_ALPHABET.length]).join('')
  return `OB-${get('year')}${get('month')}${get('day')}-${tail}`
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const money = (n: number) => `${new Intl.NumberFormat('uk-UA').format(n)} ₴`

export function telegramMessage(o: Order): string {
  const lines = o.lines.map((l, i) => {
    const size = l.product.sizes
      ? l.product.sizes.type === 'ring' ? ` · розмір ${l.size}` : ` · ${l.size} см`
      : ''
    return `${i + 1}. <b>${esc(l.product.name.ua)}</b> <i>№${l.product.num}</i>${size}\n    ${l.qty} × ${money(l.product.price)} = <b>${money(l.sum)}</b>`
  })
  const shipping = o.total >= FREE_SHIPPING_FROM ? 'безкоштовна' : 'за тарифами Нової пошти'
  return [
    `<b>ОБРІЙ · нове замовлення</b>`,
    `<code>${esc(o.id)}</code>`,
    '',
    `<b>Клієнт</b>`,
    `${esc(o.customer.name)}`,
    `${esc(o.customer.phone)}`,
    '',
    `<b>Доставка · Нова пошта</b>`,
    `${esc(o.customer.city)}, відділення ${esc(o.customer.branch)}`,
    `Доставка: ${shipping}`,
    '',
    `<b>Прикраси</b>`,
    ...lines,
    '',
    `<b>Разом: ${money(o.total)}</b>`,
    `Оплата: ${o.payment === 'cod' ? 'накладений платіж' : 'картою (ДЕМО, нічого не списано)'}`,
    `Мова сайту: ${o.lang.toUpperCase()}`,
    ...(o.customer.comment ? ['', `<b>Коментар</b>`, `<blockquote>${esc(o.customer.comment)}</blockquote>`] : []),
  ].join('\n')
}

export async function handleOrder(payload: unknown, env: Record<string, string | undefined>): Promise<OrderResult> {
  const { order, errors } = validate(payload)
  if (!order) return fail(errors)

  const full: Order = { ...order, id: makeOrderId() }
  const summary = {
    ok: true,
    orderId: full.id,
    total: full.total,
    items: full.lines.map((l) => ({ id: l.product.id, size: l.size ?? null, qty: l.qty, price: l.product.price, sum: l.sum })),
  }

  const token = env.TELEGRAM_BOT_TOKEN?.trim()
  const chatId = env.TELEGRAM_CHAT_ID?.trim()
  if (!token || !chatId) return { status: 200, body: { ...summary, demo: true } }

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: telegramMessage(full), parse_mode: 'HTML', disable_web_page_preview: true }),
      signal: AbortSignal.timeout(8000),
    })
    const data = (await res.json().catch(() => null)) as { ok?: boolean; description?: string } | null
    if (!res.ok || !data?.ok) {
      // never log the token or the URL — only the status and Telegram's own description
      console.error(`[order] telegram rejected ${full.id}: ${res.status} ${data?.description ?? ''}`)
      return { status: 502, body: { ok: false, error: 'delivery_failed' } }
    }
  } catch (e) {
    console.error(`[order] telegram unreachable for ${full.id}: ${e instanceof Error ? e.name : 'error'}`)
    return { status: 502, body: { ok: false, error: 'delivery_failed' } }
  }

  return { status: 200, body: { ...summary, demo: false } }
}
