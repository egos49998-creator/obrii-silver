import type { SVGProps } from 'react'

const base = (p: SVGProps<SVGSVGElement>) => ({
  width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.1,
  strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true, focusable: false, ...p,
})

/** Bag with a tiny ring for a clasp. */
export const BagIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}>
    <path d="M5.2 8.5h13.6l-1 11.2a1.4 1.4 0 0 1-1.4 1.3H7.6a1.4 1.4 0 0 1-1.4-1.3z" />
    <path d="M9 8.5V7a3 3 0 0 1 6 0v1.5" />
    <circle cx="12" cy="14.2" r="1.7" />
  </svg>
)
export const CloseIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M5.5 5.5l13 13M18.5 5.5l-13 13" /></svg>
)
export const PlusIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M12 5v14M5 12h14" /></svg>
)
export const MinusIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M5 12h14" /></svg>
)
export const ArrowIcon = (p: SVGProps<SVGSVGElement> & { dir?: 'left' | 'right' }) => {
  const { dir = 'right', ...rest } = p
  return (
    <svg {...base(rest)} style={{ transform: dir === 'left' ? 'scaleX(-1)' : undefined, ...rest.style }}>
      <path d="M3 12h17M14.5 6.5L20 12l-5.5 5.5" />
    </svg>
  )
}
export const ChevronIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M6 9.5l6 6 6-6" /></svg>
)
export const CheckIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
)
export const SpinnerIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M12 3a9 9 0 1 1-9 9" /></svg>
)
