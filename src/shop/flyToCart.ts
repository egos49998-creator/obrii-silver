import gsap from 'gsap'
import { prefersReducedMotion } from '../lib/device'

/**
 * A small glowing silver orb (with a hairline ring) flies from `source` along a curved arc to #cart-target,
 * then `onArrive` runs (normally useCart.add → bump). Reduced motion / no target: onArrive immediately.
 */
export function flyToCart(source: Element | null, onArrive: () => void) {
  const target = document.getElementById('cart-target')
  if (!source || prefersReducedMotion()) { onArrive(); return }

  const s = source.getBoundingClientRect()
  const t = target?.getBoundingClientRect()
  const x0 = s.left + s.width / 2
  const y0 = s.top + s.height / 2
  // no visible cart button (e.g. header hidden): fly to the top-right corner
  const x1 = t && t.width ? t.left + t.width / 2 : window.innerWidth - 40
  const y1 = t && t.width ? t.top + t.height / 2 : 38
  // control point: above the higher of the two points, pulled toward the start for a thrown arc
  const cx = x0 + (x1 - x0) * 0.25
  const cy = Math.min(y0, y1) - Math.max(120, Math.abs(x1 - x0) * 0.35)

  const orb = document.createElement('div')
  orb.setAttribute('aria-hidden', 'true')
  Object.assign(orb.style, {
    position: 'fixed', left: '0', top: '0', width: '14px', height: '14px', margin: '-7px 0 0 -7px',
    borderRadius: '50%', pointerEvents: 'none', zIndex: '1050',
    background: 'radial-gradient(circle at 35% 30%, #f4f4f6 0%, #b9bcc4 45%, #5e6270 100%)',
    boxShadow: '0 0 12px 2px rgba(191,212,255,.55), 0 0 36px 8px rgba(191,212,255,.18)',
  } satisfies Partial<CSSStyleDeclaration>)
  const halo = document.createElement('div')
  Object.assign(halo.style, {
    position: 'absolute', inset: '-9px', borderRadius: '50%', border: '1px solid rgba(244,244,246,.55)',
  } satisfies Partial<CSSStyleDeclaration>)
  orb.appendChild(halo)
  document.body.appendChild(orb)

  // faint trail of afterglow dots
  const trail: HTMLDivElement[] = []
  const p = { t: 0 }
  const point = (k: number) => {
    const u = 1 - k
    return { x: u * u * x0 + 2 * u * k * cx + k * k * x1, y: u * u * y0 + 2 * u * k * cy + k * k * y1 }
  }
  let frame = 0
  const tl = gsap.timeline({
    onComplete: () => {
      orb.remove()
      trail.forEach((d) => d.remove())
      onArrive()
    },
  })
  tl.fromTo(orb, { scale: 0, opacity: 0 }, { scale: 1.4, opacity: 1, duration: 0.18, ease: 'power2.out' })
    .to(p, {
      t: 1, duration: 0.85, ease: 'power2.inOut',
      onUpdate: () => {
        const { x, y } = point(p.t)
        gsap.set(orb, { x, y, scale: 1.4 - p.t * 0.8 })
        if (++frame % 3 === 0 && trail.length < 24) {
          const d = document.createElement('div')
          Object.assign(d.style, {
            position: 'fixed', left: '0', top: '0', width: '4px', height: '4px', margin: '-2px 0 0 -2px', borderRadius: '50%',
            background: '#f4f4f6', boxShadow: '0 0 6px rgba(191,212,255,.8)', pointerEvents: 'none', zIndex: '1049',
          } satisfies Partial<CSSStyleDeclaration>)
          document.body.appendChild(d)
          trail.push(d)
          gsap.fromTo(d, { x, y, opacity: 0.7, scale: 1 }, { opacity: 0, scale: 0.2, duration: 0.6, ease: 'power1.out' })
        }
      },
    }, 0.05)
    .to(halo, { scale: 2.2, opacity: 0, duration: 0.3, ease: 'power2.out' }, '-=0.25')
    .to(orb, { scale: 0, duration: 0.14, ease: 'power2.in' }, '-=0.12')
  gsap.set(orb, { x: x0, y: y0 })
}
