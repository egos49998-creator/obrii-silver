import { useId, type ReactNode } from 'react'
import type { Product } from '../data/products'

/**
 * Silver line-art silhouette of a piece, per model kind. Used where the WebGL canvas cannot reach
 * (cart drawer, checkout summary — they sit above z-index 5).
 */
export function Silhouette({ product, className }: { product: Product; className?: string }) {
  const id = useId().replace(/:/g, '')
  const g = `sg${id}`
  const glow = `sw${id}`
  const m = product.model
  const stroke = `url(#${g})`

  let art: ReactNode
  switch (m.kind) {
    case 'ring':
      art = m.profile === 'double' ? (
        <>
          <ellipse cx="44" cy="52" rx="22" ry="22" />
          <ellipse cx="56" cy="48" rx="22" ry="22" />
          <circle cx="50" cy="29" r="1.6" fill={stroke} />
        </>
      ) : (
        <>
          <ellipse cx="50" cy="50" rx="27" ry="27" strokeWidth={m.width > 1.4 ? 3.2 : 1.6} />
          <ellipse cx="50" cy="50" rx={m.width > 1.4 ? 21.5 : 23.5} ry={m.width > 1.4 ? 21.5 : 23.5} opacity=".45" />
          {m.engraving === 'stars' && [[30, 36], [66, 30], [72, 58], [38, 72], [58, 76]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r=".9" fill={stroke} stroke="none" />)}
          {m.engraving === 'horizon' && <path d="M24 50h52" opacity=".55" />}
          {m.profile === 'signet' && <rect x="40" y="18" width="20" height="10" rx="3" />}
        </>
      )
      break
    case 'chain':
      art = (
        <>
          <path d="M18 20c4 34 16 58 32 62 16-4 28-28 32-62" strokeDasharray={m.link === 'rope' ? '1.5 2.2' : '5 3'} strokeWidth={m.thickness > 1 ? 2.2 : 1.2} />
          <circle cx="50" cy="82" r="2.4" />
        </>
      )
      break
    case 'pendant':
      art = m.shape === 'moon' ? (
        <>
          <path d="M26 16c6 22 14 34 24 38 10-4 18-16 24-38" opacity=".5" strokeDasharray="2 2.5" />
          <path d="M58 52a17 17 0 1 0 0 30 13 13 0 1 1 0-30z" />
        </>
      ) : (
        <>
          <path d="M26 16c6 20 14 30 24 34 10-4 18-14 24-34" opacity=".5" strokeDasharray="2 2.5" />
          <circle cx="47" cy="66" r="14" opacity=".55" />
          <circle cx="54" cy="64" r="14" />
        </>
      )
      break
    case 'earring':
      art = m.shape === 'orbit' ? (
        <>
          <circle cx="36" cy="52" r="16" />
          <circle cx="47" cy="40" r="3" fill={stroke} stroke="none" />
          <circle cx="68" cy="52" r="16" />
          <circle cx="57" cy="64" r="3" fill={stroke} stroke="none" />
        </>
      ) : (
        <>
          <path d="M36 22v12M36 34c-8 12-10 20-10 26a10 10 0 0 0 20 0c0-6-2-14-10-26z" />
          <path d="M64 22v12M64 34c-8 12-10 20-10 26a10 10 0 0 0 20 0c0-6-2-14-10-26z" />
        </>
      )
      break
    case 'bracelet':
      art = m.style === 'cuff' ? (
        <>
          <path d="M28 64c-8-20 4-42 22-42s30 22 22 42" strokeWidth="3" />
          <path d="M30 58c4 8 12 12 20 12s16-4 20-12" opacity=".45" />
        </>
      ) : (
        <>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const a = (i / 8) * Math.PI * 2
            return <ellipse key={i} cx={50 + Math.cos(a) * 24} cy={50 + Math.sin(a) * 24} rx="7" ry="4.5" transform={`rotate(${(a * 180) / Math.PI + 90} ${50 + Math.cos(a) * 24} ${50 + Math.sin(a) * 24})`} />
          })}
        </>
      )
      break
  }

  return (
    <svg className={className} viewBox="0 0 100 100" fill="none" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--c-silver-700)" />
          <stop offset=".35" stopColor="var(--c-silver-100)" />
          <stop offset=".55" stopColor="var(--c-silver-300)" />
          <stop offset="1" stopColor="var(--c-silver-700)" />
        </linearGradient>
        <radialGradient id={glow} cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="var(--c-moon)" stopOpacity=".16" />
          <stop offset="1" stopColor="var(--c-moon)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="48" fill={`url(#${glow})`} stroke="none" />
      {art}
    </svg>
  )
}
