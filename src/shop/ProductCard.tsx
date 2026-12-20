import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import type { Product } from '../data/products'
import { useT } from '../i18n'
import { useCart } from '../lib/cart'
import { formatPrice } from '../lib/format'
import { prefersReducedMotion } from '../lib/device'
import { ProductView } from '../three/ProductView'
import { useTransitionNavigate } from '../motion/PageTransition'
import { useFlipStore } from './flipStore'
import { flyToCart } from './flyToCart'
import { CheckIcon, PlusIcon } from './icons'
import { defaultSize, sizeLabel } from './util'
import s from './ProductCard.module.css'

export interface ProductCardProps {
  product: Product
  className?: string
  style?: CSSProperties
  /** media aspect: tall (4/5), square, wide (5/4) */
  shape?: 'tall' | 'square' | 'wide'
  hidden?: boolean
}

export function ProductCard({ product: p, className, style, shape = 'tall', hidden }: ProductCardProps) {
  const { t, lang, pick } = useT()
  const add = useCart((st) => st.add)
  const navigate = useTransitionNavigate()
  const setFlip = useFlipStore((st) => st.set)
  const mediaRef = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const [added, setAdded] = useState(false)
  const href = `/product/${p.id}`

  useEffect(() => {
    if (!added) return
    const id = window.setTimeout(() => setAdded(false), 1800)
    return () => window.clearTimeout(id)
  }, [added])

  const open = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    if (prefersReducedMotion() || !mediaRef.current) { navigate(href); return }
    setFlip(p.id, mediaRef.current)
    navigate(href, { variant: 'none' })
  }

  const quickAdd = () => {
    const size = defaultSize(p)
    flyToCart(btnRef.current, () => add(p.id, size))
    setAdded(true)
  }

  const size = defaultSize(p)

  return (
    <article
      className={`${s.card} ${s[shape]} ${className ?? ''}`}
      style={style}
      data-product-hover
      data-cursor={t('common.cursor.view')}
      data-flip-id={p.id}
      hidden={hidden}
    >
      <a href={href} onClick={open} className={s.link} aria-label={t('shop.catalog.open', { name: pick(p.name) })}>
        <div className={s.media}>
          <span className={s.bigNum} aria-hidden="true">{p.num}</span>
          <span className={s.halo} aria-hidden="true" />
          <div ref={mediaRef} className={s.view}>
            <ProductView product={p} interaction="hover" />
          </div>
          {p.badge && <span className={s.badge}>{t(`shop.badge.${p.badge}`)}</span>}
        </div>
        <div className={s.text}>
          <span className={s.cat}>{t(`shop.categories.${p.category}`)}</span>
          <h3 className={s.name}>{pick(p.name)}</h3>
          <p className={s.tagline}>{pick(p.tagline)}</p>
        </div>
      </a>
      <div className={s.row}>
        <span className={`price ${s.price}`}>{formatPrice(p.price, lang)}</span>
        <button
          ref={btnRef}
          type="button"
          className={`${s.add} ${added ? s.isAdded : ''}`}
          onClick={quickAdd}
          aria-label={`${t('shop.card.addAria', { name: pick(p.name) })}${size != null ? `, ${t('shop.card.defaultSize', { size: sizeLabel(t, p, size) })}` : ''}`}
          data-cursor={t('common.cursor.add')}
        >
          <span className={s.addIcon}>{added ? <CheckIcon width={14} height={14} /> : <PlusIcon width={14} height={14} />}</span>
          <span>{added ? t('shop.card.added') : t('shop.card.add')}</span>
        </button>
      </div>
    </article>
  )
}
