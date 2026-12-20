import { useId } from 'react'
import { useT } from '../i18n'
import { formatPrice } from '../lib/format'
import s from './PriceRange.module.css'

/** Accessible dual-thumb range: two native range inputs over one track. */
export function PriceRange({
  min, max, step = 100, value, onChange,
}: { min: number; max: number; step?: number; value: [number, number]; onChange: (v: [number, number]) => void }) {
  const { t, lang } = useT()
  const id = useId()
  const [lo, hi] = value
  const pct = (v: number) => ((v - min) / (max - min || 1)) * 100

  return (
    <div className={s.root} role="group" aria-labelledby={`${id}-l`}>
      <div className={s.head}>
        <span id={`${id}-l`} className="eyebrow">{t('shop.catalog.price')}</span>
        <span className={s.values} aria-hidden="true">
          <span className="price">{formatPrice(lo, lang)}</span>
          <span className={s.dash}>—</span>
          <span className="price">{formatPrice(hi, lang)}</span>
        </span>
      </div>
      <div className={s.track} style={{ ['--lo' as string]: `${pct(lo)}%`, ['--hi' as string]: `${pct(hi)}%` }}>
        <span className={s.rail} aria-hidden="true" />
        <span className={s.fill} aria-hidden="true" />
        <input
          type="range" className={s.input} min={min} max={max} step={step} value={lo}
          aria-label={t('shop.catalog.priceMin')} aria-valuetext={formatPrice(lo, lang)}
          onChange={(e) => onChange([Math.min(Number(e.target.value), hi - step), hi])}
        />
        <input
          type="range" className={s.input} min={min} max={max} step={step} value={hi}
          aria-label={t('shop.catalog.priceMax')} aria-valuetext={formatPrice(hi, lang)}
          onChange={(e) => onChange([lo, Math.max(Number(e.target.value), lo + step)])}
        />
      </div>
    </div>
  )
}
