import { useT } from '../i18n'
import { MAX_QTY } from '../lib/cart'
import { MinusIcon, PlusIcon } from './icons'
import s from './QtyStepper.module.css'

export function QtyStepper({
  value, onChange, min = 1, max = MAX_QTY, size = 'md', label, id,
}: { value: number; onChange: (n: number) => void; min?: number; max?: number; size?: 'sm' | 'md'; label?: string; id?: string }) {
  const { t } = useT()
  return (
    <div className={`${s.root} ${size === 'sm' ? s.sm : ''}`} role="group" aria-label={label ?? t('shop.product.qty')} id={id}>
      <button type="button" className={s.btn} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={t('shop.qty.dec')}>
        <MinusIcon width={14} height={14} />
      </button>
      <output className={s.value} aria-live="polite" aria-label={t('shop.qty.label', { n: value })}>{value}</output>
      <button type="button" className={s.btn} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={t('shop.qty.inc')}>
        <PlusIcon width={14} height={14} />
      </button>
    </div>
  )
}
