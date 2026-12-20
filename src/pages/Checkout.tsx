// owner: shop agent
import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useT } from '../i18n'
import { useCart, type CartItem } from '../lib/cart'
import { getProduct } from '../data/products'
import { formatPrice } from '../lib/format'
import { TransitionLink, useTransitionNavigate } from '../motion/PageTransition'
import { Magnetic, SplitReveal } from '../motion/primitives'
import { Silhouette } from '../shop/Silhouette'
import { ArrowIcon, SpinnerIcon } from '../shop/icons'
import { FREE_SHIPPING_FROM, LAST_ORDER_KEY, UA_MOBILE, formatPhone, phoneDigits, plural, sizeLabel } from '../shop/util'
import s from './Checkout.module.css'

type Field = 'name' | 'phone' | 'city' | 'branch' | 'comment'
type Payment = 'cod' | 'card_demo'
type Values = Record<Field, string>
const ORDER: Field[] = ['name', 'phone', 'city', 'branch', 'comment']

function validateField(f: Field, v: string): boolean {
  const x = v.trim()
  switch (f) {
    case 'name': return x.length >= 2 && x.length <= 80 && /\p{L}.*\p{L}/u.test(x)
    case 'phone': return UA_MOBILE.test(`+380${phoneDigits(v)}`)
    case 'city': return x.length >= 2 && x.length <= 60
    case 'branch': return x.length >= 1 && x.length <= 80
    case 'comment': return x.length <= 500
  }
}

export default function Checkout() {
  const { t, lang } = useT()
  const items = useCart((st) => st.items)
  const clear = useCart((st) => st.clear)
  const navigate = useTransitionNavigate()

  const [values, setValues] = useState<Values>({ name: '', phone: '', city: '', branch: '', comment: '' })
  const [payment, setPayment] = useState<Payment>('cod')
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({})
  const [status, setStatus] = useState<'idle' | 'sending' | 'error' | 'done'>('idle')
  const [showSummaryErr, setShowSummaryErr] = useState(false)
  const snapshot = useRef<CartItem[] | null>(null)
  const refs = useRef<Partial<Record<Field, HTMLInputElement | HTMLTextAreaElement | null>>>({})

  // after success keep rendering the snapshot while the curtain covers the page
  const lines = status === 'done' && snapshot.current ? snapshot.current : items
  const total = lines.reduce((sum, i) => sum + (getProduct(i.id)?.price ?? 0) * i.qty, 0)
  const count = lines.reduce((n, i) => n + i.qty, 0)

  const invalid = (f: Field) => !!touched[f] && !validateField(f, values[f])
  const set = (f: Field, v: string) => setValues((o) => ({ ...o, [f]: v }))
  const blur = (f: Field) => setTouched((o) => ({ ...o, [f]: true }))

  const onPhone = (raw: string) => {
    const prev = phoneDigits(values.phone)
    let d = phoneDigits(raw)
    // deleting a formatting space should delete the digit before it
    if (d === prev && raw.length < values.phone.length) d = d.slice(0, -1)
    set('phone', formatPhone(d))
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (status === 'sending') return
    setTouched({ name: true, phone: true, city: true, branch: true, comment: true })
    const bad = ORDER.find((f) => !validateField(f, values[f]))
    if (bad) {
      setShowSummaryErr(true)
      refs.current[bad]?.focus()
      return
    }
    setShowSummaryErr(false)
    setStatus('sending')
    const payload = {
      customer: {
        name: values.name.trim(),
        phone: `+380${phoneDigits(values.phone)}`,
        city: values.city.trim(),
        branch: values.branch.trim(),
        comment: values.comment.trim(),
      },
      payment,
      items: items.map((i) => ({ id: i.id, size: i.size, qty: i.qty })),
      lang,
    }
    try {
      const { ok, data } = await postOrder(payload)
      if (!ok || !data?.ok || !data.orderId) throw new Error('order_failed')
      snapshot.current = items
      setStatus('done')
      try {
        sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify({ orderId: data.orderId, demo: !!data.demo, total: data.total, name: payload.customer.name }))
      } catch { /* private mode */ }
      clear()
      navigate(`/thanks/${encodeURIComponent(data.orderId)}`)
    } catch {
      setStatus('error')
    }
  }

  if (lines.length === 0) return <EmptyCheckout />

  const errId = (f: Field) => `co-${f}-err`
  const fieldProps = (f: Field) => ({
    id: `co-${f}`,
    name: f,
    value: values[f],
    'aria-invalid': invalid(f) || undefined,
    'aria-describedby': [invalid(f) ? errId(f) : '', f === 'phone' ? 'co-phone-hint' : '', f === 'comment' ? 'co-comment-count' : ''].filter(Boolean).join(' ') || undefined,
    onBlur: () => blur(f),
  })

  return (
    <div className={s.page}>
      <header className={s.hero}>
        <p className="eyebrow">{t('shop.checkout.eyebrow')}</p>
        <h1 className={s.title}>
          <SplitReveal as="span" trigger="mount">{t('shop.checkout.titleA')}</SplitReveal>{' '}
          <SplitReveal as="span" trigger="mount" delay={0.15} className={s.titleB} lineClassName="metal-text">{t('shop.checkout.titleB')}</SplitReveal>
        </h1>
        <p className={s.lead}>{t('shop.checkout.lead')}</p>
      </header>

      <div className={s.layout}>
        <form className={s.form} onSubmit={submit} noValidate>
          {showSummaryErr && ORDER.some((f) => !validateField(f, values[f])) && (
            <p className={s.formErr} role="alert">{t('shop.checkout.errorsSummary')}</p>
          )}

          <Section n="01" title={t('shop.checkout.contact')}>
            <FieldRow id="co-name" label={t('shop.checkout.name')} error={invalid('name') ? t('shop.checkout.err.name') : ''} errId={errId('name')}>
              <input {...fieldProps('name')} ref={(el) => { refs.current.name = el }} className={s.input} autoComplete="name" maxLength={80}
                placeholder={t('shop.checkout.namePh')} onChange={(e) => set('name', e.target.value)} />
            </FieldRow>
            <FieldRow id="co-phone" label={t('shop.checkout.phone')} error={invalid('phone') ? t('shop.checkout.err.phone') : ''} errId={errId('phone')}
              hint={<span id="co-phone-hint">{t('shop.checkout.phoneHint')}</span>}>
              <div className={`${s.phone} ${invalid('phone') ? s.phoneBad : ''}`}>
                <span className={s.prefix} aria-hidden="true">+380</span>
                <input {...fieldProps('phone')} ref={(el) => { refs.current.phone = el }} className={s.input} type="tel" inputMode="numeric"
                  autoComplete="tel-national" placeholder="67 123 45 67" aria-label={`${t('shop.checkout.phone')}, +380`}
                  onChange={(e) => onPhone(e.target.value)} />
              </div>
            </FieldRow>
          </Section>

          <Section n="02" title={t('shop.checkout.delivery')}>
            <div className={s.np}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.1"><path d="M3 8l9-5 9 5v8l-9 5-9-5z" /><path d="M3 8l9 5 9-5M12 13v8" /></svg>
              <span>{t('shop.checkout.npNote')}</span>
            </div>
            <div className={s.pair}>
              <FieldRow id="co-city" label={t('shop.checkout.city')} error={invalid('city') ? t('shop.checkout.err.city') : ''} errId={errId('city')}>
                <input {...fieldProps('city')} ref={(el) => { refs.current.city = el }} className={s.input} autoComplete="address-level2" maxLength={60}
                  placeholder={t('shop.checkout.cityPh')} onChange={(e) => set('city', e.target.value)} />
              </FieldRow>
              <FieldRow id="co-branch" label={t('shop.checkout.branch')} error={invalid('branch') ? t('shop.checkout.err.branch') : ''} errId={errId('branch')}>
                <input {...fieldProps('branch')} ref={(el) => { refs.current.branch = el }} className={s.input} maxLength={80}
                  placeholder={t('shop.checkout.branchPh')} onChange={(e) => set('branch', e.target.value)} />
              </FieldRow>
            </div>
            <FieldRow id="co-comment" label={<>{t('shop.checkout.comment')} <em className={s.opt}>{t('shop.checkout.optional')}</em></>}
              error={invalid('comment') ? t('shop.checkout.err.comment') : ''} errId={errId('comment')}
              hint={<span id="co-comment-count" className={values.comment.length > 450 ? s.countWarn : ''}>{t('shop.checkout.chars', { n: values.comment.length })}</span>}>
              <textarea {...fieldProps('comment')} ref={(el) => { refs.current.comment = el }} className={`${s.input} ${s.textarea}`} rows={3} maxLength={500}
                placeholder={t('shop.checkout.commentPh')} onChange={(e) => set('comment', e.target.value)} />
            </FieldRow>
          </Section>

          <Section n="03" title={t('shop.checkout.paymentTitle')}>
            <div className={s.pay} role="radiogroup" aria-label={t('shop.checkout.paymentTitle')}>
              {(['cod', 'card_demo'] as const).map((m) => (
                <label key={m} className={`${s.payOpt} ${payment === m ? s.payOn : ''}`}>
                  <input type="radio" name="payment" value={m} checked={payment === m} onChange={() => setPayment(m)} className="sr-only" />
                  <span className={s.radio} aria-hidden="true" />
                  <span className={s.payText}>
                    <span className={s.payTitle}>{m === 'cod' ? t('shop.checkout.cod') : t('shop.checkout.card')}</span>
                    <span className={s.payNote}>{m === 'cod' ? t('shop.checkout.codNote') : t('shop.checkout.cardNote')}</span>
                  </span>
                </label>
              ))}
            </div>
            {payment === 'card_demo' && (
              // Decorative only: no card inputs are ever rendered and no payment data is collected.
              <div className={s.demo} role="note">
                <div className={s.demoCard} aria-hidden="true">
                  <span className={s.demoChip} />
                  <span className={s.demoDots}>•••• •••• •••• 0925</span>
                  <span className={s.demoBrand}>OBRII · DEMO</span>
                </div>
                <div>
                  <p className={s.demoTitle}>{t('shop.checkout.demoTitle')}</p>
                  <p className={s.demoText}>{t('shop.checkout.demoText')}</p>
                </div>
              </div>
            )}
          </Section>

          {status === 'error' && (
            <div className={s.sendErr} role="alert">
              <p className={s.sendErrTitle}>{t('shop.checkout.errorTitle')}</p>
              <p>{t('shop.checkout.errorText')}</p>
            </div>
          )}

          <div className={s.submitRow}>
            <Magnetic strength={0.2} className={s.submitWrap}>
              <button type="submit" className={s.submit} disabled={status === 'sending' || status === 'done'} aria-busy={status === 'sending'} data-cursor={t('common.cursor.open')}>
                <span>{status === 'sending' ? t('shop.checkout.sending') : status === 'error' ? t('shop.checkout.retry') : t('shop.checkout.submit')}</span>
                {status === 'sending' ? <SpinnerIcon width={20} height={20} className={s.spin} /> : <span className={`price ${s.submitSum}`}>{formatPrice(total, lang)}</span>}
              </button>
            </Magnetic>
            <p className={s.legal}>{t('shop.checkout.legal')}</p>
          </div>
        </form>

        <aside className={s.summary} aria-labelledby="co-summary">
          <div className={s.summaryInner}>
            <div className={s.sumHead}>
              <h2 id="co-summary" className={s.sumTitle}>{t('shop.checkout.summary')}</h2>
              <span className={s.sumCount}>{plural(t, lang, 'shop.pieces', count)}</span>
            </div>
            <ul className={s.sumList}>
              {lines.map((i) => <SummaryLine key={i.key} item={i} />)}
            </ul>
            <dl className={s.totals}>
              <div><dt>{t('shop.cart.subtotal')}</dt><dd className="price">{formatPrice(total, lang)}</dd></div>
              <div><dt>{t('shop.checkout.shipping')}</dt><dd>{total >= FREE_SHIPPING_FROM ? t('shop.checkout.free') : t('shop.checkout.byTariff')}</dd></div>
              <div className={s.grand}><dt>{t('shop.checkout.total')}</dt><dd className="price">{formatPrice(total, lang)}</dd></div>
            </dl>
            <button type="button" className={s.edit} onClick={() => useCart.getState().setOpen(true)}>{t('shop.checkout.edit')}</button>
          </div>
        </aside>
      </div>
    </div>
  )
}

function Section({ n, title, children }: { n: string; title: string; children: ReactNode }) {
  return (
    <fieldset className={s.section}>
      <legend className={s.legend}><span className={s.legendNum}>{n}</span>{title}</legend>
      <div className={s.fields}>{children}</div>
    </fieldset>
  )
}

function FieldRow({ id, label, error, errId, hint, children }: { id: string; label: ReactNode; error: string; errId: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className={`${s.field} ${error ? s.fieldBad : ''}`}>
      <label htmlFor={id} className={s.label}>{label}</label>
      {children}
      <div className={s.below}>
        {error ? <p id={errId} className={s.err}>{error}</p> : <span />}
        {hint && <span className={s.hint}>{hint}</span>}
      </div>
    </div>
  )
}

function SummaryLine({ item }: { item: CartItem }) {
  const { t, lang, pick } = useT()
  const p = getProduct(item.id)
  if (!p) return null
  return (
    <li className={s.sumLine}>
      <span className={s.sumThumb}><Silhouette product={p} className={s.sumSil} /></span>
      <span className={s.sumMeta}>
        <span className={s.sumName}>{pick(p.name)}</span>
        <span className={s.sumSub}>{[sizeLabel(t, p, item.size), `× ${item.qty}`].filter(Boolean).join(' · ')}</span>
      </span>
      <span className={`price ${s.sumPrice}`}>{formatPrice(p.price * item.qty, lang)}</span>
    </li>
  )
}

function EmptyCheckout() {
  const { t } = useT()
  return (
    <div className={s.empty}>
      <svg className={s.emptyArt} viewBox="0 0 200 120" aria-hidden="true">
        <path d="M10 96h180" stroke="var(--c-line-strong)" />
        <path d="M60 96a40 40 0 0 1 80 0" fill="none" stroke="var(--c-silver-300)" />
        <path d="M80 96a20 20 0 0 1 40 0" fill="none" stroke="var(--c-silver-700)" strokeDasharray="2 4" />
      </svg>
      <p className="eyebrow">{t('shop.checkout.eyebrow')}</p>
      <h1 className={s.emptyTitle}>{t('shop.checkout.emptyTitle')}</h1>
      <p className={s.emptyText}>{t('shop.checkout.emptyText')}</p>
      <TransitionLink to="/catalog" className={s.emptyLink}>{t('shop.checkout.emptyCta')} <ArrowIcon width={18} height={18} /></TransitionLink>
    </div>
  )
}

type OrderResponse = { ok?: boolean; orderId?: string; demo?: boolean; total?: number } | null

/** POST /api/order. In the static demo build (no server) the same order logic runs in the browser, always in demo mode. */
async function postOrder(payload: unknown): Promise<{ ok: boolean; data: OrderResponse }> {
  if (import.meta.env.VITE_STATIC_DEMO === '1') {
    const { handleOrder } = await import('../../api/_lib/handleOrder')
    const { status, body } = await handleOrder(JSON.parse(JSON.stringify(payload)), {})
    return { ok: status >= 200 && status < 300, data: body as OrderResponse }
  }
  const res = await fetch('/api/order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
  return { ok: res.ok, data: (await res.json().catch(() => null)) as OrderResponse }
}
