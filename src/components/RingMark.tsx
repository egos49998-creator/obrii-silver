// owner: content agent. Tiny brand mark: a ring crossed by the horizon line.
import { useId } from 'react'

export function RingMark({ className, size = 22 }: { className?: string; size?: number }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`rm${id}`} x1="3" y1="4" x2="21" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--c-silver-700)" />
          <stop offset="0.45" stopColor="var(--c-silver-100)" />
          <stop offset="1" stopColor="var(--c-silver-500)" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="7.6" stroke={`url(#rm${id})`} strokeWidth="1.25" />
      <path d="M1.5 12.6h21" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" opacity="0.7" />
    </svg>
  )
}
