// CONTRACT — owner: animation agent. Lenis + GSAP ScrollTrigger sync. Wraps the app once.
// Also: scroll to top on route change; disabled (native scroll) under prefers-reduced-motion.
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { useLocation, useNavigationType } from 'react-router'
import Lenis from 'lenis'
import { gsap, ScrollTrigger } from './gsap'
import { useReducedMotion } from '../lib/device'

let instance: Lenis | null = null
export const getLenis = () => instance
export const setLenisInstance = (l: Lenis | null) => { instance = l }

/* ---------------------------------------------------------------- scroll lock (ref-counted) */
let locks = 0
function applyLock() {
  const locked = locks > 0
  document.documentElement.style.overflow = locked ? 'hidden' : ''
  if (instance) {
    if (locked) instance.stop()
    else instance.start()
  }
}
/** Locks page scroll (Lenis + native). Returns an idempotent release function. */
export function lockScroll(): () => void {
  locks++
  applyLock()
  let released = false
  return () => {
    if (released) return
    released = true
    locks = Math.max(0, locks - 1)
    applyLock()
  }
}

/* ---------------------------------------------------------------- imperative helpers */
const headerOffset = () => {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--header-h')
  return -(parseFloat(v) || 0)
}

/** Scroll to a y position or element. Smooth by default (instant under reduced motion / no Lenis). */
export function scrollToTarget(target: number | HTMLElement, opts: { immediate?: boolean } = {}) {
  const immediate = !!opts.immediate
  const lenis = instance
  if (lenis) {
    lenis.scrollTo(target, {
      immediate,
      force: true,
      offset: typeof target === 'number' ? 0 : headerOffset(),
      duration: immediate ? undefined : 1.4,
    })
    return
  }
  const y = typeof target === 'number' ? target : target.getBoundingClientRect().top + window.scrollY + headerOffset()
  window.scrollTo({ top: y, behavior: immediate ? 'instant' : 'smooth' })
}

/** Instantly jump to the top of the page. */
export const resetScroll = () => scrollToTarget(0, { immediate: true })

/**
 * Smooth-scroll to an in-page hash ("#craft"). Waits (up to ~1.5s) for the element to mount, e.g. after a route swap.
 * Resolves true if the element was found.
 */
export function scrollToHash(hash: string, opts: { immediate?: boolean } = {}): Promise<boolean> {
  const id = decodeURIComponent(hash.replace(/^#/, ''))
  if (!id) {
    scrollToTarget(0, opts)
    return Promise.resolve(true)
  }
  return new Promise((resolve) => {
    const t0 = performance.now()
    const tryFind = () => {
      const el = document.getElementById(id)
      if (el) {
        scrollToTarget(el, opts)
        resolve(true)
      } else if (performance.now() - t0 < 1500) requestAnimationFrame(tryFind)
      else resolve(false)
    }
    tryFind()
  })
}

/* Set by PageTransition while it owns the scroll reset of a curtain navigation. */
let routeScrollHandled = false
export const markRouteScrollHandled = () => { routeScrollHandled = true }

let refreshTimer = 0
/** Debounced ScrollTrigger.refresh (safe to call often). */
export function scheduleRefresh(delay = 120) {
  window.clearTimeout(refreshTimer)
  refreshTimer = window.setTimeout(() => {
    instance?.resize()
    ScrollTrigger.refresh()
  }, delay)
}

/* scroll positions per history entry, restored on back/forward */
const positions = new Map<string, number>()

export function SmoothScroll({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion()
  const location = useLocation()
  const navType = useNavigationType()
  const lastY = useRef(0)
  const prev = useRef({ key: location.key, pathname: location.pathname })

  /* Lenis lifecycle */
  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
    const onNativeScroll = () => { lastY.current = window.scrollY }
    window.addEventListener('scroll', onNativeScroll, { passive: true })

    if (reduced) {
      setLenisInstance(null)
      return () => window.removeEventListener('scroll', onNativeScroll)
    }
    const lenis = new Lenis({
      duration: 1.1,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.4,
      autoRaf: false,
    })
    setLenisInstance(lenis)
    lenis.on('scroll', ScrollTrigger.update)
    const tick = (time: number) => lenis.raf(time * 1000)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)
    applyLock() // a preloader may have locked before Lenis existed
    ScrollTrigger.refresh()

    return () => {
      window.removeEventListener('scroll', onNativeScroll)
      gsap.ticker.remove(tick)
      gsap.ticker.lagSmoothing(500, 33)
      lenis.destroy()
      if (instance === lenis) setLenisInstance(null)
    }
  }, [reduced])

  /* refresh ScrollTrigger whenever the document height changes (lazy routes, images, fonts) */
  useEffect(() => {
    let lastH = document.documentElement.scrollHeight
    const ro = new ResizeObserver(() => {
      const h = document.documentElement.scrollHeight
      if (Math.abs(h - lastH) > 2) {
        lastH = h
        scheduleRefresh(200)
      }
    })
    ro.observe(document.body)
    document.fonts?.ready.then(() => scheduleRefresh(50))
    return () => ro.disconnect()
  }, [])

  /* route change: scroll to top / hash / restored position, then refresh triggers once content has mounted */
  useLayoutEffect(() => {
    const p = prev.current
    if (p.key === location.key) return
    positions.set(p.key, lastY.current)
    const samePath = p.pathname === location.pathname
    prev.current = { key: location.key, pathname: location.pathname }

    if (routeScrollHandled) {
      routeScrollHandled = false
    } else if (location.hash) {
      scrollToHash(location.hash, { immediate: !samePath })
    } else if (navType === 'POP' && positions.has(location.key)) {
      const target = positions.get(location.key)!
      resetScroll()
      // restore once the page is tall enough
      const t0 = performance.now()
      const restore = () => {
        const max = document.documentElement.scrollHeight - window.innerHeight
        if (max >= target - 2 || performance.now() - t0 > 1200) scrollToTarget(Math.min(target, max), { immediate: true })
        else requestAnimationFrame(restore)
      }
      requestAnimationFrame(restore)
    } else if (!samePath) {
      resetScroll()
    }

    let raf2 = 0
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => scheduleRefresh(0))
    })
    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
  }, [location.key, location.pathname, location.hash, navType])

  return <>{children}</>
}
