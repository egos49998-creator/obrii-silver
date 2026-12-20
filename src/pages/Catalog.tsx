// owner: shop agent
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import gsap from 'gsap'
import { Flip } from 'gsap/Flip'
import { CATEGORIES, PRODUCTS, type Category, type Product } from '../data/products'
import { useT } from '../i18n'
import { prefersReducedMotion } from '../lib/device'
import { SplitReveal, Reveal } from '../motion/primitives'
import { ProductCard } from '../shop/ProductCard'
import { PriceRange } from '../shop/PriceRange'
import { ChevronIcon } from '../shop/icons'
import { plural } from '../shop/util'
import s from './Catalog.module.css'

gsap.registerPlugin(Flip)

type Sort = 'curated' | 'priceAsc' | 'priceDesc' | 'new'
const SORTS: Sort[] = ['curated', 'priceAsc', 'priceDesc', 'new']
const PRICE_MIN = Math.floor(Math.min(...PRODUCTS.map((p) => p.price)) / 100) * 100
const PRICE_MAX = Math.ceil(Math.max(...PRODUCTS.map((p) => p.price)) / 100) * 100
const SHAPES = ['tall', 'square', 'tall', 'wide', 'square', 'tall', 'square'] as const
const freshness = (p: Product) => (p.badge === 'new' ? 2 : p.badge === 'limited' ? 1 : 0)

function sortProducts(list: Product[], sort: Sort) {
  const arr = [...list]
  if (sort === 'priceAsc') arr.sort((a, b) => a.price - b.price || a.num.localeCompare(b.num))
  if (sort === 'priceDesc') arr.sort((a, b) => b.price - a.price || a.num.localeCompare(b.num))
  if (sort === 'new') arr.sort((a, b) => freshness(b) - freshness(a) || b.num.localeCompare(a.num))
  return arr
}

export default function Catalog() {
  const { t, lang } = useT()
  const [params, setParams] = useSearchParams()
  const rawCat = params.get('cat')
  const cat: Category | 'all' = CATEGORIES.includes(rawCat as Category) ? (rawCat as Category) : 'all'
  const [price, setPrice] = useState<[number, number]>([PRICE_MIN, PRICE_MAX])
  const [sort, setSort] = useState<Sort>('curated')

  const gridRef = useRef<HTMLDivElement>(null)
  const flipState = useRef<Flip.FlipState | null>(null)
  const flipTl = useRef<gsap.core.Timeline | null>(null)
  const prevKey = useRef('')

  const ordered = useMemo(() => sortProducts(PRODUCTS, sort), [sort])
  const isVisible = (p: Product) => (cat === 'all' || p.category === cat) && p.price >= price[0] && p.price <= price[1]
  const visible = ordered.filter(isVisible)
  const visibleKey = visible.map((p) => p.id).join(',')
  const slotOf = new Map(visible.map((p, i) => [p.id, i]))

  const counts = useMemo(() => {
    const m: Record<string, number> = { all: PRODUCTS.length }
    for (const c of CATEGORIES) m[c] = PRODUCTS.filter((p) => p.category === c).length
    return m
  }, [])

  /** capture layout before any state change that moves cards */
  const change = (fn: () => void) => {
    const grid = gridRef.current
    if (grid && !prefersReducedMotion()) {
      flipState.current = Flip.getState(grid.querySelectorAll('[data-flip-id]'), { props: 'opacity' })
    }
    fn()
  }

  useLayoutEffect(() => {
    const state = flipState.current
    flipState.current = null
    const changed = prevKey.current !== visibleKey
    prevKey.current = visibleKey
    if (!state || !changed || !gridRef.current) return
    flipTl.current?.kill()
    flipTl.current = Flip.from(state, {
      targets: gridRef.current.querySelectorAll('[data-flip-id]'),
      duration: 0.95,
      ease: 'expo.inOut',
      absolute: true,
      stagger: 0.025,
      prune: true,
      onEnter: (els) => gsap.fromTo(els,
        { opacity: 0, scale: 0.88, clipPath: 'inset(18% 12% 18% 12%)' },
        { opacity: 1, scale: 1, clipPath: 'inset(0% 0% 0% 0%)', duration: 0.9, delay: 0.35, ease: 'expo.out', stagger: 0.05, clearProps: 'clipPath,opacity,scale' }),
      onLeave: (els) => gsap.to(els, { opacity: 0, scale: 0.9, clipPath: 'inset(18% 12% 18% 12%)', duration: 0.45, ease: 'power2.in' }),
      onComplete: () => { gsap.set(gridRef.current?.querySelectorAll('[data-flip-id]') ?? [], { clearProps: 'clipPath,opacity,scale,transform' }) },
    })
  }, [visibleKey])

  useLayoutEffect(() => () => { flipTl.current?.kill() }, [])

  const setCat = (c: Category | 'all') => change(() => {
    const next = new URLSearchParams(params)
    if (c === 'all') next.delete('cat'); else next.set('cat', c)
    setParams(next, { replace: true, preventScrollReset: true })
  })
  const reset = () => change(() => {
    setPrice([PRICE_MIN, PRICE_MAX])
    setSort('curated')
    setParams(new URLSearchParams(), { replace: true, preventScrollReset: true })
  })
  const dirty = cat !== 'all' || price[0] !== PRICE_MIN || price[1] !== PRICE_MAX || sort !== 'curated'

  return (
    <div className={s.page}>
      <header className={s.hero}>
        <p className={`eyebrow ${s.eyebrow}`}>{t('shop.catalog.eyebrow')}</p>
        <h1 className={s.title}>
          <SplitReveal as="span" className={s.titleA} trigger="mount" type="chars">{t('shop.catalog.titleA')}</SplitReveal>
          <SplitReveal as="span" className={s.titleB} lineClassName="metal-text" trigger="mount" type="chars" delay={0.2}>{t('shop.catalog.titleB')}</SplitReveal>
        </h1>
        <div className={s.heroMeta}>
          <p className={s.count}>
            <span className={s.countNum}>{String(visible.length).padStart(2, '0')}</span>
            <span className={s.countLabel}>{plural(t, lang, 'shop.pieces', visible.length).replace(/^\d+\s/, '')}</span>
          </p>
          <p className={s.lead}>{t('shop.catalog.lead')}</p>
        </div>
      </header>

      <Reveal className={s.filters} innerClassName={s.filtersInner} direction="up" scale={1} duration={1.1}>
        <div className={s.cats} role="group" aria-label={t('shop.catalog.category')}>
          {(['all', ...CATEGORIES] as const).map((c) => (
            <button
              key={c}
              type="button"
              className={`${s.chip} ${cat === c ? s.chipOn : ''}`}
              aria-pressed={cat === c}
              onClick={() => cat !== c && setCat(c)}
            >
              <span>{t(`shop.categories.${c}`)}</span>
              <sup className={s.chipCount}>{counts[c]}</sup>
            </button>
          ))}
        </div>
        <div className={s.controls}>
          <PriceRange min={PRICE_MIN} max={PRICE_MAX} value={price} onChange={(v) => change(() => setPrice(v))} />
          <label className={s.sort}>
            <span className="eyebrow">{t('shop.catalog.sort')}</span>
            <span className={s.selectWrap}>
              <select value={sort} onChange={(e) => { const v = e.target.value as Sort; change(() => setSort(v)) }} className={s.select}>
                {SORTS.map((o) => <option key={o} value={o}>{t(`shop.catalog.sorts.${o}`)}</option>)}
              </select>
              <ChevronIcon width={16} height={16} className={s.selectIcon} />
            </span>
          </label>
          <button type="button" className={s.reset} onClick={reset} disabled={!dirty}>{t('shop.catalog.reset')}</button>
        </div>
        <p className="sr-only" aria-live="polite">{t('shop.catalog.showing', { n: visible.length, total: PRODUCTS.length })}</p>
      </Reveal>

      <div ref={gridRef} className={s.grid}>
        {ordered.map((p) => {
          const slot = slotOf.get(p.id)
          return (
            <ProductCard
              key={p.id}
              product={p}
              hidden={slot === undefined}
              shape={SHAPES[(slot ?? 0) % SHAPES.length]}
              className={`${s.item} ${s[`slot${(slot ?? 0) % 7}`]}`}
            />
          )
        })}
      </div>

      {visible.length === 0 && (
        <div className={s.empty}>
          <svg viewBox="0 0 200 40" className={s.emptyLine} aria-hidden="true">
            <path d="M0 30h200" stroke="var(--c-line-strong)" />
            <path d="M84 30a16 16 0 0 1 32 0" stroke="var(--c-silver-300)" fill="none" />
          </svg>
          <p className={s.emptyTitle}>{t('shop.catalog.emptyTitle')}</p>
          <p className={s.emptyText}>{t('shop.catalog.emptyText')}</p>
          <button type="button" className={s.emptyBtn} onClick={reset}>{t('shop.catalog.reset')}</button>
        </div>
      )}
    </div>
  )
}
