// Static, WebGL-free stand-in: an SVG ring in a silver gradient under a soft moon glow.
import { useId, type CSSProperties, type ReactNode } from 'react'
import s from '../three.module.css'

/** `children`: optional piece-specific line art drawn instead of the generic ring. */
export function Fallback({ className, style, label, children }: { className?: string; style?: CSSProperties; label?: string; children?: ReactNode }) {
  const id = useId().replace(/:/g, '')
  return (
    <div className={[s.fallback, className].filter(Boolean).join(' ')} style={style} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {children ?? <svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id={`${id}g`} cx="50%" cy="45%" r="50%">
            <stop offset="0%" style={{ stopColor: 'var(--c-moon)', stopOpacity: 0.28 }} />
            <stop offset="55%" style={{ stopColor: 'var(--c-moon)', stopOpacity: 0.06 }} />
            <stop offset="100%" style={{ stopColor: 'var(--c-moon)', stopOpacity: 0 }} />
          </radialGradient>
          <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="0.35">
            <stop offset="0%" style={{ stopColor: 'var(--c-silver-700)' }} />
            <stop offset="22%" style={{ stopColor: 'var(--c-silver-300)' }} />
            <stop offset="38%" style={{ stopColor: 'var(--c-silver-100)' }} />
            <stop offset="52%" style={{ stopColor: 'var(--c-silver-300)' }} />
            <stop offset="72%" style={{ stopColor: 'var(--c-silver-700)' }} />
            <stop offset="90%" style={{ stopColor: 'var(--c-silver-300)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--c-silver-100)' }} />
          </linearGradient>
          <linearGradient id={`${id}i`} x1="1" y1="0" x2="0" y2="1">
            <stop offset="0%" style={{ stopColor: 'var(--c-silver-500)' }} />
            <stop offset="50%" style={{ stopColor: 'var(--c-graphite-2)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--c-silver-300)' }} />
          </linearGradient>
        </defs>
        <ellipse cx="200" cy="140" rx="190" ry="140" fill={`url(#${id}g)`} />
        {/* inner wall (seen through the hole) */}
        <ellipse cx="200" cy="150" rx="104" ry="52" fill="none" stroke={`url(#${id}i)`} strokeWidth="10" opacity="0.7" />
        {/* band */}
        <ellipse cx="200" cy="146" rx="118" ry="64" fill="none" stroke={`url(#${id}s)`} strokeWidth="20" />
        <ellipse cx="200" cy="146" rx="118" ry="64" fill="none" style={{ stroke: 'var(--c-silver-100)' }} strokeWidth="1" opacity="0.55" />
        {/* horizon engraving */}
        <ellipse cx="200" cy="141" rx="118" ry="62" fill="none" style={{ stroke: 'var(--c-night)' }} strokeWidth="0.8" opacity="0.6" />
        {/* a single glint */}
        <g transform="translate(132 92)" style={{ fill: 'var(--c-silver-100)' }}>
          <path d="M0 -14 L1.4 -1.4 L14 0 L1.4 1.4 L0 14 L-1.4 1.4 L-14 0 L-1.4 -1.4 Z" opacity="0.9" />
          <circle r="2.4" />
        </g>
      </svg>}
    </div>
  )
}
