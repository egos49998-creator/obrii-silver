// CONTRACT — owner: shop agent. Right slide-in cart panel. Mounted once in App.
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation } from 'react-router'
import gsap from 'gsap'
import { useT } from '../i18n'
import { useCart, useCartCount, useCartTotal, type CartItem } from '../lib/cart'
import { getProduct } from '../data/products'
import { formatPrice } from '../lib/format'
import { prefersReducedMotion } from '../lib/device'
import { lockScroll } from '../motion/SmoothScroll'
import { TransitionLink } from '../motion/PageTransition'
import { AnimatedNumber } from '../motion/primitives'
import { CloseIcon, ArrowIcon } from './icons'
import { QtyStepper } from './QtyStepper'
import { Silhouette } from './Silhouette'
import { FREE_SHIPPING_FROM, plural, sizeLabel } from './util'
import s from './CartDrawer.module.css'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function CartDrawer() {
  const { t, lang } = useT()
  const open = useCart((st) => st.open)
  const setOpen = useCart((st) => st.setOpen)
  const items = useCart((st) => st.items)
  const count = useCartCount()
  const total = useCartTotal()
  const location = useLocation()

  const rootRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  const tlRef = useRef<gsap.core.Timeline | null>(null)
  const mounted = useRef(false)
  const unlock = useRef<(() => void) | null>(null)

  const close = useCallback(() => setOpen(false), [setOpen])

  useEffect(() => () => { unlock.current?.() }, [])

  // close on navigation
  useEffect(() => { close() }, [location.pathname, close])

  useLayoutEffect(() => {
    const root = rootRef.current, panel = panelRef.current, overlay = overlayRef.current
    if (!root || !panel || !overlay) return
    const reduced = prefersReducedMotion()
    tlRef.current?.kill()

    if (!mounted.current) {
      mounted.current = true
      gsap.set(root, { autoAlpha: open ? 1 : 0 })
      if (!open) return
    }

    if (open) {
      returnFocus.current = document.activeElement as HTMLElement | null
      unlock.current?.()
      unlock.current = lockScroll() // ref-counted: stops Lenis + native scroll
      const rows = panel.querySelectorAll('[data-reveal]')
      const tl = gsap.timeline({ onComplete: () => closeRef.current?.focus({ preventScroll: true }) })
      tl.set(root, { autoAlpha: 1 })
      if (reduced) {
        tl.fromTo(panel, { opacity: 0 }, { opacity: 1, clipPath: 'inset(0 0 0 0%)', duration: 0.2 })
          .fromTo(overlay, { opacity: 0 }, { opacity: 1, duration: 0.2 }, 0)
      } else {
        tl.fromTo(overlay, { opacity: 0 }, { opacity: 1, duration: 0.6, ease: 'power2.out' }, 0)
          .fromTo(panel, { clipPath: 'inset(0 0 0 100%)', opacity: 1 }, { clipPath: 'inset(0 0 0 0%)', duration: 0.9, ease: 'expo.inOut' }, 0)
          .fromTo(panel.querySelector('[data-inner]'), { x: 80 }, { x: 0, duration: 1.1, ease: 'expo.out' }, 0.15)
          .fromTo(rows, { y: 36, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, stagger: 0.07, ease: 'expo.out' }, 0.4)
      }
      tlRef.current = tl
    } else {
      const tl = gsap.timeline({
        onComplete: () => {
          gsap.set(root, { autoAlpha: 0 })
          unlock.current?.()
          unlock.current = null
          const el = returnFocus.current
          if (el && document.contains(el)) el.focus({ preventScroll: true })
          returnFocus.current = null
        },
      })
      if (reduced) tl.to([panel, overlay], { opacity: 0, duration: 0.15 })
      else {
        tl.to(panel, { clipPath: 'inset(0 0 0 100%)', duration: 0.7, ease: 'expo.inOut' }, 0)
          .to(overlay, { opacity: 0, duration: 0.6, ease: 'power2.inOut' }, 0.1)
      }
      tlRef.current = tl
    }
  }, [open])

  // Esc + focus trap
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); return }
      if (e.key !== 'Tab' || !panelRef.current) return
      const nodes = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((n) => n.offsetParent !== null)
      if (!nodes.length) return
      const first = nodes[0], last = nodes[nodes.length - 1]
      if (!panelRef.current.contains(document.activeElement)) { e.preventDefault(); first.focus(); return }
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, close])

  const left = Math.max(0, FREE_SHIPPING_FROM - total)
  const progress = Math.min(1, total / FREE_SHIPPING_FROM)

  return (
    <div ref={rootRef} className={s.root} inert={!open} aria-hidden={!open}>
      <div ref={overlayRef} className={s.overlay} onClick={close} aria-hidden="true" />
      <div ref={panelRef} className={s.panel} role="dialog" aria-modal="true" aria-labelledby="cart-title">
        <div className={s.inner} data-inner>
          <header className={s.head} data-reveal>
            <h2 id="cart-title" className={s.title}>
              {t('shop.cart.title')} <span className={s.titleCount}>{plural(t, lang, 'shop.pieces', count)}</span>
            </h2>
            <button ref={closeRef} type="button" className={s.close} onClick={close} aria-label={t('shop.cart.close')} data-cursor={t('common.nav.close')}>
              <CloseIcon width={22} height={22} />
            </button>
          </header>

          {items.length === 0 ? (
            <div className={s.empty}>
              <svg className={s.moon} viewBox="0 0 120 120" aria-hidden="true" data-reveal>
                <circle cx="60" cy="60" r="44" fill="none" stroke="var(--c-line-strong)" strokeWidth="1" />
                <path d="M74 22a40 40 0 1 0 0 76 32 32 0 1 1 0-76z" fill="none" stroke="var(--c-silver-300)" strokeWidth="1" />
              </svg>
              <p className={s.emptyTitle} data-reveal>{t('shop.cart.emptyTitle')}</p>
              <p className={s.emptyText} data-reveal>{t('shop.cart.emptyText')}</p>
              <TransitionLink to="/catalog" className={s.emptyCta} onClick={close} data-reveal>
                {t('shop.cart.emptyCta')} <ArrowIcon width={18} height={18} />
              </TransitionLink>
            </div>
          ) : (
            <>
              <ul className={s.list}>
                {items.map((it) => <Line key={it.key} item={it} />)}
              </ul>
              <footer className={s.foot} data-reveal>
                <div className={s.ship}>
                  <span>{left > 0 ? t('shop.cart.shippingLeft', { sum: formatPrice(left, lang) }) : t('shop.cart.shippingFree')}</span>
                  <span className={s.bar} aria-hidden="true"><span style={{ transform: `scaleX(${progress})` }} /></span>
                </div>
                <div className={s.totalRow}>
                  <span className="eyebrow">{t('shop.cart.subtotal')}</span>
                  <AnimatedNumber value={total} format={(n) => formatPrice(n, lang)} className={`price ${s.total}`} />
                </div>
                <TransitionLink to="/checkout" className={s.cta} onClick={close} data-cursor={t('common.cursor.open')}>
                  <span>{t('shop.cart.checkout')}</span>
                  <ArrowIcon width={20} height={20} />
                </TransitionLink>
                <button type="button" className={s.continue} onClick={close}>{t('shop.cart.continue')}</button>
              </footer>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function Line({ item }: { item: CartItem }) {
  const { t, lang, pick } = useT()
  const setQty = useCart((st) => st.setQty)
  const remove = useCart((st) => st.remove)
  const ref = useRef<HTMLLIElement>(null)
  const p = getProduct(item.id)
  if (!p) return null

  const collapse = () => {
    const el = ref.current
    if (!el || prefersReducedMotion()) { remove(item.key); return }
    gsap.timeline({ onComplete: () => remove(item.key) })
      .to(el, { x: 40, opacity: 0, duration: 0.35, ease: 'power2.in' })
      .to(el, { height: 0, paddingTop: 0, paddingBottom: 0, marginTop: 0, borderWidth: 0, duration: 0.45, ease: 'expo.inOut' })
  }

  return (
    <li ref={ref} className={s.line} data-reveal>
      <TransitionLink to={`/product/${p.id}`} className={s.thumb} aria-label={pick(p.name)} tabIndex={-1}>
        <Silhouette product={p} className={s.sil} />
        <span className={s.thumbNum} aria-hidden="true">{p.num}</span>
      </TransitionLink>
      <div className={s.meta}>
        <TransitionLink to={`/product/${p.id}`} className={s.name}>{pick(p.name)}</TransitionLink>
        <span className={s.sub}>
          {t(`shop.categories.${p.category}`)}{item.size != null && <> · {sizeLabel(t, p, item.size)}</>}
        </span>
        <span className={`price ${s.unit}`}>{formatPrice(p.price, lang)}</span>
        <div className={s.controls}>
          <QtyStepper size="sm" value={item.qty} onChange={(n) => (n < 1 ? collapse() : setQty(item.key, n))} min={0} label={`${t('shop.product.qty')}: ${pick(p.name)}`} />
          <button type="button" className={s.remove} onClick={collapse} aria-label={t('shop.cart.removeAria', { name: pick(p.name) })}>
            {t('shop.cart.remove')}
          </button>
        </div>
      </div>
      <span className={`price ${s.lineSum}`}>{formatPrice(p.price * item.qty, lang)}</span>
    </li>
  )
}
