// owner: content agent. Horizontal gallery of 3D product windows with giant numbers and a progress line.
import { useCallback, useEffect, useRef, type CSSProperties } from 'react'
import { useT } from '../../i18n'
import { PRODUCTS } from '../../data/products'
import { formatPrice } from '../../lib/format'
import { TransitionLink } from '../../motion/PageTransition'
import { HorizontalScroll, Magnetic, RollText } from '../../motion/primitives'
import { ProductView } from '../../three/ProductView'
import s from './Collection.module.css'

const ITEMS = PRODUCTS.slice(0, 8)

export function Collection() {
  const { t, pick, lang } = useT()
  const root = useRef<HTMLElement>(null)
  const barRef = useRef<HTMLSpanElement>(null)
  const countRef = useRef<HTMLSpanElement>(null)
  const progRef = useRef<HTMLDivElement>(null)

  // progress comes from HorizontalScroll (pinned on desktop, native swipe on mobile); visibility from the section rect
  const onProgress = useCallback((p: number) => {
    if (barRef.current) barRef.current.style.transform = `scaleX(${p.toFixed(4)})`
    if (countRef.current) countRef.current.textContent = String(Math.min(ITEMS.length, Math.floor(p * (ITEMS.length - 0.001)) + 1)).padStart(2, '0')
  }, [])

  useEffect(() => {
    const el = root.current
    if (!el) return
    let raf = 0
    let inView = false
    const tick = () => {
      raf = 0
      if (!inView) return
      const r = el.getBoundingClientRect()
      const vh = window.innerHeight
      const mobile = window.innerWidth <= 820
      const active = mobile ? r.top < vh * 0.4 && r.bottom > vh * 0.75 : r.top < vh * 0.12 && r.bottom > vh * 0.88
      progRef.current?.toggleAttribute('data-active', active)
      raf = requestAnimationFrame(tick)
    }
    const io = new IntersectionObserver(([e]) => {
      inView = e.isIntersecting
      if (!inView) progRef.current?.removeAttribute('data-active')
      if (inView && !raf) raf = requestAnimationFrame(tick)
    })
    io.observe(el)
    return () => { io.disconnect(); cancelAnimationFrame(raf) }
  }, [])

  return (
    <section ref={root} className={s.collection} aria-labelledby="collection-title">
      <HorizontalScroll className={s.hs} trackClassName={s.track} onProgress={onProgress}>
        <div className={s.intro}>
          <p className="eyebrow"><span className={s.idx}>(02)</span> {t('home.collection.eyebrow')}</p>
          <h2 id="collection-title" className={s.title}>
            <span>{t('home.collection.title1')}</span>
            <em>{t('home.collection.title2')}</em>
          </h2>
          <p className={s.lead}>{t('home.collection.lead')}</p>
          <p className={s.hint} aria-hidden="true">
            <span className="eyebrow">{t('home.collection.hint')}</span>
            <svg viewBox="0 0 48 12" width="48" height="12" fill="none"><path d="M0 6h46M41 1l5 5-5 5" stroke="currentColor" strokeWidth="1" /></svg>
          </p>
        </div>

        {ITEMS.map((p, i) => (
          <article
            key={p.id}
            className={s.slide}
            data-product-hover
            data-cursor={t('common.cursor.view')}
            style={{ '--i': i } as CSSProperties}
          >
            <TransitionLink to={`/product/${p.id}`} className={s.link}>
              <span className={s.num} aria-hidden="true">{p.num}</span>
              <div className={s.frame}>
                <span className={s.frameGlow} aria-hidden="true" />
                <ProductView product={p} interaction="hover" className={s.view} />
                {p.badge && <span className={s.badge}>{t(`shop.badge.${p.badge}`)}</span>}
              </div>
              <div className={s.meta}>
                <h3 className={s.name}>{pick(p.name)}</h3>
                <p className={s.tagline}>{pick(p.tagline)}</p>
                <p className={`${s.price} price`}>{formatPrice(p.price, lang)}</p>
              </div>
            </TransitionLink>
          </article>
        ))}

        <div className={s.end}>
          <Magnetic strength={0.4}>
            <TransitionLink to="/catalog" className={s.all} data-cursor={t('common.cursor.open')}>
              <span className={s.allRing} aria-hidden="true" />
              <span className={s.allText}><RollText>{t('home.collection.all')}</RollText></span>
              <span className={s.allSub}>{t('home.collection.allSub')}</span>
            </TransitionLink>
          </Magnetic>
        </div>
      </HorizontalScroll>

      <div ref={progRef} className={`${s.progress} over`} aria-hidden="true">
        <span className={s.count}><span ref={countRef}>01</span> <i>{t('home.collection.of')}</i> {String(ITEMS.length).padStart(2, '0')}</span>
        <span className={s.bar}><span ref={barRef} className={s.barFill} /></span>
      </div>
    </section>
  )
}
