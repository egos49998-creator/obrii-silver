// owner: shop agent
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useParams } from 'react-router'
import gsap from 'gsap'
import { PRODUCTS, getProduct, getRelated, type Product as P } from '../data/products'
import { useT } from '../i18n'
import { useCart } from '../lib/cart'
import { formatPrice } from '../lib/format'
import { prefersReducedMotion } from '../lib/device'
import { ProductViewer } from '../three/ProductViewer'
import { ImageSlot } from '../components/ImageSlot'
import { TransitionLink } from '../motion/PageTransition'
import { Magnetic, SplitReveal } from '../motion/primitives'
import { getLenis } from '../motion/SmoothScroll'
import { useFlipStore } from '../shop/flipStore'
import { flyToCart } from '../shop/flyToCart'
import { ProductCard } from '../shop/ProductCard'
import { QtyStepper } from '../shop/QtyStepper'
import { Accordion } from '../shop/Accordion'
import { ArrowIcon, BagIcon } from '../shop/icons'
import s from './Product.module.css'

export default function Product() {
  const { id = '' } = useParams()
  const product = getProduct(id)
  if (!product) return <NotFoundPiece />
  return <ProductInner key={product.id} product={product} />
}

function ProductInner({ product: p }: { product: P }) {
  const { t, lang, pick } = useT()
  const add = useCart((st) => st.add)
  const setOpen = useCart((st) => st.setOpen)
  const take = useFlipStore((st) => st.take)

  const [size, setSize] = useState<number | undefined>(undefined)
  const [qty, setQty] = useState(1)
  const [error, setError] = useState(false)
  const [toast, setToast] = useState(0)

  const pageRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const addRef = useRef<HTMLButtonElement>(null)
  const sizesRef = useRef<HTMLFieldSetElement>(null)

  const idx = PRODUCTS.findIndex((x) => x.id === p.id)
  const prev = PRODUCTS[(idx - 1 + PRODUCTS.length) % PRODUCTS.length]
  const next = PRODUCTS[(idx + 1) % PRODUCTS.length]
  const related = getRelated(p.id, 4)
  const isRing = p.sizes?.type === 'ring'

  // entrance: shared-element FLIP from the catalog card, or a clip-path reveal on direct loads
  useLayoutEffect(() => {
    const rect = take(p.id)
    const viewer = viewerRef.current
    const page = pageRef.current
    if (!viewer || !page) return
    window.scrollTo(0, 0)
    getLenis()?.scrollTo(0, { immediate: true, force: true })
    const rise = page.querySelectorAll('[data-rise]')
    if (prefersReducedMotion()) return

    const ctx = gsap.context(() => {
      const tl = gsap.timeline()
      if (rect) {
        const f = viewer.getBoundingClientRect()
        tl.fromTo(viewer,
          { x: rect.x - f.left, y: rect.y - f.top, scaleX: rect.w / f.width, scaleY: rect.h / f.height, transformOrigin: '0 0' },
          { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: 0.9, ease: 'expo.inOut', clearProps: 'transform' })
          .fromTo(frameRef.current, { opacity: 0 }, { opacity: 1, duration: 0.8, ease: 'power2.out' }, 0.5)
          .fromTo(rise, { y: 48, opacity: 0 }, { y: 0, opacity: 1, duration: 1, stagger: 0.06, ease: 'expo.out' }, 0.55)
      } else {
        tl.fromTo(frameRef.current, { clipPath: 'inset(50% 0% 50% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, ease: 'expo.inOut', clearProps: 'clipPath' })
          .fromTo(viewer, { scale: 0.86 }, { scale: 1, duration: 1.4, ease: 'expo.out', clearProps: 'transform' }, 0.2)
          .fromTo(rise, { y: 48, opacity: 0 }, { y: 0, opacity: 1, duration: 1, stagger: 0.06, ease: 'expo.out' }, 0.3)
      }
    }, page)
    return () => ctx.revert()
  }, [p.id, take])

  useEffect(() => {
    if (!toast) return
    const tm = window.setTimeout(() => setToast(0), 4200)
    return () => window.clearTimeout(tm)
  }, [toast])

  const onAdd = () => {
    if (p.sizes && size == null) {
      setError(true)
      sizesRef.current?.querySelector('input')?.focus()
      return
    }
    flyToCart(addRef.current, () => add(p.id, size, qty))
    setToast((n) => n + 1)
  }

  const errId = `size-err-${p.id}`

  return (
    <div ref={pageRef} className={s.page}>
      <nav className={s.crumbs} aria-label={t('shop.product.back')} data-rise>
        <TransitionLink to="/catalog" className={s.back}>
          <ArrowIcon dir="left" width={18} height={18} /> {t('shop.product.back')}
        </TransitionLink>
        <span className={s.counter}>
          <span className={s.counterNow}>{p.num}</span> <span className={s.counterOf}>/ {String(PRODUCTS.length).padStart(2, '0')}</span>
        </span>
      </nav>

      <div className={s.layout}>
        <div className={s.stage}>
          <div ref={frameRef} className={s.frame} aria-hidden="true">
            <span className={s.frameNum}>{p.num}</span>
            <span className={s.frameOrbit} />
          </div>
          <div ref={viewerRef} className={s.viewer}>
            <ProductViewer product={p} className={s.viewerInner} />
          </div>
        </div>

        <div className={s.info}>
          <p className={s.meta} data-rise>
            <span>№ {p.num}</span>
            <span className={s.metaDot} aria-hidden="true" />
            <TransitionLink to={`/catalog?cat=${p.category}`} className={s.metaCat}>{t(`shop.categories.${p.category}`)}</TransitionLink>
            {p.badge && <span className={s.badge}>{t(`shop.badge.${p.badge}`)}</span>}
          </p>
          <h1 className={s.name} data-rise>{pick(p.name)}</h1>
          <p className={s.tagline} data-rise>{pick(p.tagline)}</p>
          <p className={`price ${s.price}`} data-rise>{formatPrice(p.price, lang)}</p>

          {p.sizes && (
            <fieldset
              ref={sizesRef}
              className={`${s.sizes} ${error ? s.sizesError : ''}`}
              aria-describedby={`${errId}-hint${error ? ` ${errId}` : ''}`}
              aria-invalid={error || undefined}
              data-rise
            >
              <legend className={s.legend}>
                <span className="eyebrow">{isRing ? t('shop.product.sizeRing') : t('shop.product.sizeLength')}</span>
                <span id={`${errId}-hint`} className={s.hint}>{isRing ? t('shop.product.sizeGuide') : t('shop.product.lengthGuide')}</span>
              </legend>
              <div className={s.chips}>
                {p.sizes.values.map((v) => (
                  <label key={v} className={`${s.chip} ${size === v ? s.chipOn : ''}`}>
                    <input
                      type="radio"
                      name={`size-${p.id}`}
                      value={v}
                      checked={size === v}
                      onChange={() => { setSize(v); setError(false) }}
                      className="sr-only"
                    />
                    <span>{isRing ? String(v).replace('.', ',') : v}</span>
                    {!isRing && <small>{lang === 'ua' ? 'см' : 'cm'}</small>}
                  </label>
                ))}
              </div>
              {error && <p id={errId} className={s.error} role="alert">{isRing ? t('shop.product.sizeError') : t('shop.product.lengthError')}</p>}
            </fieldset>
          )}

          <div className={s.buy} data-rise>
            <QtyStepper value={qty} onChange={setQty} />
            <Magnetic strength={0.25} className={s.addWrap}>
              <button ref={addRef} type="button" className={s.add} onClick={onAdd} data-cursor={t('common.cursor.add')}>
                <span>{t('shop.product.add')}</span>
                <span className={`price ${s.addSum}`}>{formatPrice(p.price * qty, lang)}</span>
              </button>
            </Magnetic>
          </div>
          <div className={s.toastSlot} aria-live="polite">
            {toast > 0 && (
              <div key={toast} className={s.toast}>
                <BagIcon width={16} height={16} />
                <span>{t('shop.product.added', { name: pick(p.name) })}</span>
                <button type="button" onClick={() => setOpen(true)} className={s.toastBtn}>{t('shop.product.openCart')}</button>
              </div>
            )}
          </div>

          <p className={s.hallmark} data-rise>
            <svg viewBox="0 0 40 20" width="40" height="20" aria-hidden="true"><rect x=".5" y=".5" width="39" height="19" rx="9.5" fill="none" stroke="currentColor" /><text x="20" y="14" textAnchor="middle" fontSize="9" fill="currentColor" fontFamily="var(--f-sans)">925</text></svg>
            {t('shop.product.hallmark')}
          </p>

          <div className={s.acc} data-rise>
            <Accordion title={t('shop.product.acc.description')} defaultOpen>
              <p className={s.desc}>{pick(p.description)}</p>
            </Accordion>
            <Accordion title={t('shop.product.acc.material')}>
              <dl className={s.specs}>
                <div><dt>{t('shop.product.material')}</dt><dd>{pick(p.material)}</dd></div>
                <div><dt>{t('shop.product.weight')}</dt><dd>{t('shop.product.grams', { v: String(p.weight).replace('.', lang === 'ua' ? ',' : '.') })}</dd></div>
                <div><dt>{t('shop.product.dimensions')}</dt><dd>{pick(p.dimensions)}</dd></div>
                <div><dt>925</dt><dd>{t('shop.product.hallmark')}</dd></div>
              </dl>
              <p><span className={s.careLabel}>{t('shop.product.care')}. </span>{pick(p.care)}</p>
            </Accordion>
            <Accordion title={t('shop.product.acc.delivery')}>
              <p>{t('shop.product.delivery.a')}</p>
              <p className="price">{t('shop.product.delivery.b')}</p>
              <p>{t('shop.product.delivery.c')}</p>
            </Accordion>
          </div>
        </div>
      </div>

      <ImageSlot src={`/images/products/${p.id}.jpg`} alt={t('shop.product.photo', { name: pick(p.name) })} hideIfMissing className={s.photo} />

      <nav className={s.pager} aria-label={`${t('shop.product.prev')} / ${t('shop.product.next')}`}>
        <TransitionLink to={`/product/${prev.id}`} className={s.pagerLink} data-cursor={t('common.cursor.open')}>
          <span className="eyebrow"><ArrowIcon dir="left" width={16} height={16} /> {t('shop.product.prev')}</span>
          <span className={s.pagerName}><em>{prev.num}</em> {pick(prev.name)}</span>
        </TransitionLink>
        <TransitionLink to={`/product/${next.id}`} className={`${s.pagerLink} ${s.pagerNext}`} data-cursor={t('common.cursor.open')}>
          <span className="eyebrow">{t('shop.product.next')} <ArrowIcon width={16} height={16} /></span>
          <span className={s.pagerName}>{pick(next.name)} <em>{next.num}</em></span>
        </TransitionLink>
      </nav>

      <section className={s.related} aria-labelledby="related-title">
        <h2 id="related-title" className={s.relatedTitle}>
          <SplitReveal as="span" type="words">{t('shop.product.related')}</SplitReveal>{' '}
          <SplitReveal as="span" type="words" className={s.relatedItalic} delay={0.1}>{t('shop.product.relatedB')}</SplitReveal>
        </h2>
        <div className={s.relatedGrid}>
          {related.map((r, i) => (
            <ProductCard key={r.id} product={r} shape={i % 2 ? 'square' : 'tall'} className={s[`rel${i}`]} />
          ))}
        </div>
      </section>
    </div>
  )
}

function NotFoundPiece() {
  const { t } = useT()
  return (
    <div className={s.nf}>
      <svg className={s.nfArt} viewBox="0 0 240 240" aria-hidden="true">
        <circle cx="120" cy="120" r="92" fill="none" stroke="var(--c-line-strong)" strokeDasharray="2 6" />
        <circle cx="120" cy="120" r="64" fill="none" stroke="var(--c-silver-700)" />
        <path d="M20 168h200" stroke="var(--c-silver-300)" />
      </svg>
      <p className="eyebrow">{t('shop.product.notFoundEyebrow')}</p>
      <h1 className={s.nfTitle}>{t('shop.product.notFoundTitle')}</h1>
      <p className={s.nfText}>{t('shop.product.notFoundText')}</p>
      <TransitionLink to="/catalog" className={s.nfLink}>
        {t('shop.product.notFoundBack')} <ArrowIcon width={18} height={18} />
      </TransitionLink>
    </div>
  )
}
