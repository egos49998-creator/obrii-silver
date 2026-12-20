// owner: shop agent
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useParams } from 'react-router'
import gsap from 'gsap'
import { useT } from '../i18n'
import { prefersReducedMotion } from '../lib/device'
import { ThanksRing } from '../three/HeroRing'
import { TransitionLink } from '../motion/PageTransition'
import { SplitReveal } from '../motion/primitives'
import { ArrowIcon } from '../shop/icons'
import { LAST_ORDER_KEY } from '../shop/util'
import s from './Thanks.module.css'

interface LastOrder { orderId: string; demo: boolean; total?: number; name?: string }

export default function Thanks() {
  const { t } = useT()
  const { orderId = '' } = useParams()
  const id = orderId.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24)
  const rootRef = useRef<HTMLDivElement>(null)

  const last = useMemo<LastOrder | null>(() => {
    try {
      const v = JSON.parse(sessionStorage.getItem(LAST_ORDER_KEY) ?? 'null') as LastOrder | null
      return v && v.orderId === id ? v : null
    } catch { return null }
  }, [id])

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.fromTo('[data-fade]', { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 1.2, stagger: 0.12, delay: 0.9, ease: 'expo.out' })
      gsap.fromTo('[data-line]', { scaleX: 0 }, { scaleX: 1, duration: 1.6, delay: 0.5, ease: 'expo.inOut' })
    }, root)
    return () => ctx.revert()
  }, [])

  return (
    <div ref={rootRef} className={s.page}>
      <div className={s.ring} aria-hidden="true">
        <ThanksRing />
      </div>
      <div className={s.glow} aria-hidden="true" />

      <div className={`${s.content} over`}>
        <p className={`eyebrow ${s.eyebrow}`} data-fade>{t('shop.thanks.eyebrow')}</p>
        <h1 className={s.title}>
          <SplitReveal as="span" trigger="mount" type="chars" className={s.titleA}>{t('shop.thanks.titleA')}</SplitReveal>
          <SplitReveal as="span" trigger="mount" type="words" delay={0.25} className={s.titleB} lineClassName="metal-text">{t('shop.thanks.titleB')}</SplitReveal>
        </h1>

        <span className={s.line} data-line aria-hidden="true" />

        <div className={s.order}>
          <span className="eyebrow">{t('shop.thanks.order')}</span>
          <SplitReveal as="p" trigger="mount" type="chars" delay={0.6} className={s.orderId}>{id || '—'}</SplitReveal>
        </div>

        <p className={s.text} data-fade>{t('shop.thanks.text')}</p>
        {last?.demo && <p className={s.demo} data-fade>{t('shop.thanks.demo')}</p>}

        <div className={s.links} data-fade>
          <TransitionLink to="/catalog" className={s.primary} data-cursor={t('common.cursor.open')}>
            {t('shop.thanks.back')} <ArrowIcon width={18} height={18} />
          </TransitionLink>
          <TransitionLink to="/" className={s.secondary}>{t('shop.thanks.home')}</TransitionLink>
        </div>
      </div>
    </div>
  )
}
