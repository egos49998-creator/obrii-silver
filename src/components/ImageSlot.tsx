// CONTRACT — owner: content agent. Image placeholder slot for client files.
// If src loads → shows image. If missing → beautiful gradient placeholder with a travelling glint (or nothing when hideIfMissing).
import { useState, type CSSProperties, type ReactNode } from 'react'
import { useAssetExists } from './assets'
import s from './ImageSlot.module.css'

export interface ImageSlotProps {
  src: string
  alt: string
  className?: string
  style?: CSSProperties
  hideIfMissing?: boolean
  label?: string
  /** optional: object-position for the image */
  position?: string
  /** optional: eager loading for above-the-fold images */
  eager?: boolean
  /** optional: line art shown in the placeholder instead of the default horizon mark */
  art?: ReactNode
}

export function ImageSlot({ src, alt, className, style, hideIfMissing, label, position, eager, art }: ImageSlotProps) {
  const exists = useAssetExists(src, 'image')
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const showImage = exists === true && !failed

  if (hideIfMissing && !showImage) return null

  return (
    <div
      className={`${s.slot} ${className ?? ''}`}
      style={style}
      data-state={showImage ? (loaded ? 'loaded' : 'loading') : exists === null ? 'checking' : 'placeholder'}
    >
      <div className={s.placeholder} role={showImage ? undefined : 'img'} aria-label={showImage ? undefined : alt}>
        <span className={s.glint} aria-hidden="true" />
        {art ? <span className={s.art} aria-hidden="true">{art}</span> : (
          <svg className={s.mark} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="7.6" stroke="currentColor" strokeWidth="0.6" />
            <path d="M1.5 12.6h21" stroke="currentColor" strokeWidth="0.45" />
          </svg>
        )}
        {label && <span className={s.label} aria-hidden="true">{label}</span>}
      </div>
      {showImage && (
        <img
          className={s.img}
          src={src}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          style={position ? { objectPosition: position } : undefined}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      )}
    </div>
  )
}
