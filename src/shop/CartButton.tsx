// CONTRACT — owner: shop agent. Header cart button. id="cart-target" (fly-to-cart destination). Counter bounces on useCart().bump.
import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { useT } from '../i18n'
import { useCart, useCartCount } from '../lib/cart'
import { prefersReducedMotion } from '../lib/device'
import { BagIcon } from './icons'
import s from './CartButton.module.css'

export function CartButton({ className }: { className?: string }) {
  const { t } = useT()
  const count = useCartCount()
  const bump = useCart((st) => st.bump)
  const setOpen = useCart((st) => st.setOpen)
  const countRef = useRef<HTMLSpanElement>(null)
  const iconRef = useRef<HTMLSpanElement>(null)
  const ringRef = useRef<HTMLSpanElement>(null)
  const first = useRef(true)

  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (prefersReducedMotion()) return
    const tl = gsap.timeline()
    tl.fromTo(countRef.current, { scale: 1.9, y: -6 }, { scale: 1, y: 0, duration: 1.1, ease: 'elastic.out(1.1, 0.35)' }, 0)
      .fromTo(iconRef.current, { rotate: -14 }, { rotate: 0, duration: 1, ease: 'elastic.out(1, 0.3)' }, 0)
      .fromTo(ringRef.current, { scale: 0.6, opacity: 0.9 }, { scale: 2.1, opacity: 0, duration: 0.8, ease: 'power2.out' }, 0)
    return () => { tl.kill() }
  }, [bump])

  return (
    <button
      id="cart-target"
      type="button"
      className={`${s.btn} ${className ?? ''}`}
      onClick={() => setOpen(true)}
      aria-label={t('shop.cart.count', { n: count })}
      aria-haspopup="dialog"
      data-cursor={t('common.cursor.open')}
    >
      <span className={s.icon} ref={iconRef}><BagIcon width={22} height={22} /></span>
      <span className={s.label} aria-hidden="true">{t('common.cart.label')}</span>
      <span className={`${s.count} ${count > 0 ? s.filled : ''}`} aria-hidden="true">
        <span ref={ringRef} className={s.ring} />
        <span ref={countRef} className={s.num}>{count}</span>
      </span>
    </button>
  )
}
