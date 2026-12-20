// owner: content agent. Smooth in-page scrolling that respects Lenis and reduced motion.
import { getLenis } from '../motion/SmoothScroll'
import { prefersReducedMotion } from '../lib/device'

export function scrollToId(id: string, immediate = false) {
  const el = document.getElementById(id)
  if (!el) return false
  const lenis = getLenis()
  const instant = immediate || prefersReducedMotion()
  if (lenis) lenis.scrollTo(el, { duration: instant ? 0 : 1.6, immediate: instant })
  else el.scrollIntoView({ behavior: instant ? 'auto' : 'smooth', block: 'start' })
  return true
}

export function scrollToTop() {
  const lenis = getLenis()
  if (lenis) lenis.scrollTo(0, { duration: prefersReducedMotion() ? 0 : 1.8 })
  else window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
}
