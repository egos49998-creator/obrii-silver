// CONTRACT — owner: animation agent. Animated film grain overlay (fixed, pointer-events none, z var(--z-grain)).
import { useEffect, useRef } from 'react'
import s from './Grain.module.css'

const TILE = 256
let cached: string | null = null

/** One 256px noise tile, generated once per session. The layer jumps between offsets in CSS steps —
 *  since the tile repeats every 256px, each offset reads as a fresh frame (compositor-only, no repaints). */
function noiseTile(): string | null {
  if (cached) return cached
  const c = document.createElement('canvas')
  c.width = c.height = TILE
  const g = c.getContext('2d')
  if (!g) return null
  const img = g.createImageData(TILE, TILE)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    // signed grain: light specks and dark specks around transparent, so the layer barely shifts mean brightness
    const v = Math.random() * 2 - 1
    const light = v > 0
    d[i] = d[i + 1] = d[i + 2] = light ? 255 : 0
    d[i + 3] = Math.pow(Math.abs(v), 1.4) * 255
  }
  g.putImageData(img, 0, 0)
  cached = c.toDataURL('image/png')
  return cached
}

export function Grain({ opacity }: { opacity?: number }) {
  const layer = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const url = noiseTile()
    if (url && layer.current) layer.current.style.backgroundImage = `url(${url})`
  }, [])
  return (
    <div className={s.root} aria-hidden="true" style={opacity != null ? { opacity } : undefined}>
      <div ref={layer} className={s.layer} />
    </div>
  )
}
