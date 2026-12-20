// CONTRACT — owner: animation agent. Mounted once in App. Silver horizon line sweeps the screen and opens the new page.
// Navigation goes through TransitionLink / useTransitionNavigate so the curtain can cover BEFORE the route swaps.
import {
  forwardRef, useCallback, useEffect, useLayoutEffect, useRef,
  type AnchorHTMLAttributes, type MouseEvent,
} from 'react'
import { Link, useLocation, useNavigate, useNavigationType } from 'react-router'
import { gsap, ScrollTrigger, EASE } from './gsap'
import { useApp } from '../lib/appStore'
import { prefersReducedMotion } from '../lib/device'
import { useT } from '../i18n'
import { lockScroll, markRouteScrollHandled, resetScroll, scrollToHash } from './SmoothScroll'
import s from './PageTransition.module.css'

export type TransitionVariant = 'curtain' | 'none'
export interface TransitionOptions { variant?: TransitionVariant; replace?: boolean }

/* ------------------------------------------------------------------ controller (module singleton) */
interface Curtain {
  cover: () => Promise<void>
  reveal: (short?: boolean) => Promise<void>
  forceOpen: () => void
}
let curtain: Curtain | null = null
let busy = false
let commitWaiters: Array<() => void> = []

const frames = (n = 2) => new Promise<void>((r) => {
  const step = () => (--n <= 0 ? r() : requestAnimationFrame(step))
  requestAnimationFrame(step)
})
const timeout = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/** Resolves when the router committed a new location (PageTransition's layout effect) or after `ms`. */
const waitForCommit = (ms: number) => Promise.race([new Promise<void>((r) => commitWaiters.push(r)), timeout(ms)])

/** Waits while <main> still shows the Suspense placeholder (an empty div). */
async function waitForContent(ms: number) {
  const t0 = performance.now()
  while (performance.now() - t0 < ms) {
    const first = document.querySelector('main')?.firstElementChild
    if (!first || first.childElementCount > 0 || !(first as HTMLElement).style.minHeight) return
    await timeout(40)
  }
}

async function runCurtain(swap: () => void, hash: string) {
  if (busy) return
  if (!curtain) { swap(); return }
  busy = true
  const app = useApp.getState()
  app.setTransitioning(true)
  const unlock = lockScroll()
  const watchdog = window.setTimeout(() => curtain?.forceOpen(), 7000)
  try {
    await curtain.cover()
    markRouteScrollHandled()
    commitWaiters = []
    const committed = waitForCommit(4000)
    swap()
    await committed
    resetScroll()
    await waitForContent(2500)
    await frames(2)
    ScrollTrigger.refresh()
    if (hash) await scrollToHash(hash, { immediate: true })
    else resetScroll()
    await curtain.reveal()
  } catch {
    curtain?.forceOpen()
  } finally {
    window.clearTimeout(watchdog)
    unlock()
    busy = false
    useApp.getState().setTransitioning(false)
  }
}

/* ------------------------------------------------------------------ overlay */
export function PageTransition() {
  const { t } = useT()
  const root = useRef<HTMLDivElement>(null)
  const top = useRef<HTMLDivElement>(null)
  const bottom = useRef<HTMLDivElement>(null)
  const line = useRef<HTMLDivElement>(null)
  const glow = useRef<HTMLDivElement>(null)
  const mark = useRef<HTMLDivElement>(null)
  const location = useLocation()
  const navType = useNavigationType()
  const lastKey = useRef(location.key)

  useLayoutEffect(() => {
    const el = root.current!
    const panels = [top.current!, bottom.current!]
    const ctx = gsap.context(() => {})
    const setIdle = () => {
      gsap.set(top.current, { yPercent: -101 })
      gsap.set(bottom.current, { yPercent: 101 })
      gsap.set(line.current, { scaleX: 0, opacity: 0 })
      gsap.set([glow.current, mark.current], { opacity: 0 })
      gsap.set(el, { visibility: 'hidden', opacity: 1 })
      el.removeAttribute('data-active')
    }
    ctx.add(setIdle)
    let current: gsap.core.Timeline | null = null
    const play = (tl: gsap.core.Timeline) =>
      new Promise<void>((resolve) => {
        current?.kill()
        current = tl
        // keep the timeline's own onComplete (e.g. setIdle) — overwriting it left the overlay active and blocking clicks
        const own = tl.eventCallback('onComplete') as (() => void) | undefined
        tl.eventCallback('onComplete', () => { own?.(); resolve() })
        tl.eventCallback('onInterrupt', () => resolve())
      })

    curtain = {
      cover: () => {
        el.setAttribute('data-active', '')
        if (prefersReducedMotion()) {
          gsap.set(panels, { yPercent: 0 })
          return play(gsap.timeline().fromTo(el, { visibility: 'visible', opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'none' }))
        }
        const tl = gsap.timeline({ defaults: { ease: EASE.inOut } })
        tl.set(el, { visibility: 'visible', opacity: 1 })
          .fromTo(line.current, { scaleX: 0, opacity: 1, transformOrigin: '0% 50%' }, { scaleX: 1, duration: 0.55 })
          .fromTo(glow.current, { opacity: 0, scaleX: 0.2 }, { opacity: 0.55, scaleX: 1, duration: 0.65 }, 0.05)
          .fromTo(top.current, { yPercent: -101 }, { yPercent: 0, duration: 0.7 }, 0.22)
          .fromTo(bottom.current, { yPercent: 101 }, { yPercent: 0, duration: 0.7 }, 0.22)
          .fromTo(mark.current, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.45, ease: EASE.out }, 0.6)
          .to({}, { duration: 0.05 })
        return play(tl)
      },
      reveal: (short = false) => {
        el.setAttribute('data-active', '')
        if (prefersReducedMotion()) {
          gsap.set(panels, { yPercent: 0 })
          return play(gsap.timeline({ onComplete: setIdle })
            .set(el, { visibility: 'visible' })
            .fromTo(el, { opacity: 1 }, { opacity: 0, duration: short ? 0.25 : 0.4, ease: 'none' }))
        }
        const d = short ? 0.75 : 0.95
        const tl = gsap.timeline({ defaults: { ease: EASE.inOut }, onComplete: setIdle })
        if (short) {
          tl.set(el, { visibility: 'visible', opacity: 1 })
            .set(panels, { yPercent: 0 })
            .set(line.current, { scaleX: 1, opacity: 1, transformOrigin: '50% 50%' })
            .set(glow.current, { opacity: 0.7, scaleX: 1 })
        }
        tl.to(mark.current, { opacity: 0, y: -6, duration: 0.3, ease: 'power2.in' }, 0)
          .to(glow.current, { opacity: 0.8, duration: 0.2, ease: 'power2.out' }, 0)
          .to(top.current, { yPercent: -101, duration: d }, short ? 0.05 : 0.1)
          .to(bottom.current, { yPercent: 101, duration: d }, short ? 0.05 : 0.1)
          .to(line.current, { scaleX: 0, transformOrigin: '50% 50%', duration: d * 0.8 }, short ? 0.15 : 0.3)
          .to(glow.current, { opacity: 0, scaleX: 0.3, duration: d * 0.8 }, short ? 0.15 : 0.3)
        return play(tl)
      },
      forceOpen: () => {
        current?.kill()
        setIdle()
      },
    }
    return () => {
      current?.kill()
      curtain = null
      ctx.revert()
    }
  }, [])

  /* notify runCurtain when the new route committed; play a short reveal for browser back/forward */
  useLayoutEffect(() => {
    if (lastKey.current === location.key) return
    lastKey.current = location.key
    const waiters = commitWaiters
    commitWaiters = []
    waiters.forEach((w) => w())
    if (!busy && navType === 'POP' && curtain) {
      busy = true
      useApp.getState().setTransitioning(true)
      curtain.reveal(true).finally(() => {
        busy = false
        useApp.getState().setTransitioning(false)
      })
    }
  }, [location.key, navType])

  /* safety net: never leave the curtain on screen if the overlay unmounts mid-run */
  useEffect(() => () => { if (busy) useApp.getState().setTransitioning(false) }, [])

  return (
    <div ref={root} className={s.root} aria-hidden="true">
      <div ref={top} className={`${s.panel} ${s.top}`} />
      <div ref={bottom} className={`${s.panel} ${s.bottom}`} />
      <div ref={glow} className={s.glow} />
      <div ref={line} className={s.line} />
      <div ref={mark} className={s.mark}>{t('common.brand')}</div>
    </div>
  )
}

/* ------------------------------------------------------------------ navigation API */
// Resolve against a fixed origin so it works the same with BrowserRouter and HashRouter (static demo build).
const LOCAL = 'http://obrii.local'
function splitTo(to: string, fromPath = '/') {
  const url = new URL(to, LOCAL + fromPath)
  return { url, sameOrigin: url.origin === LOCAL }
}

/** Navigate with the curtain (default) or instantly ('none' — used by shared-element catalog→product transitions). */
export function useTransitionNavigate() {
  const navigate = useNavigate()
  const location = useLocation()
  const here = useRef(location)
  here.current = location
  return useCallback(
    (to: string, opts: TransitionOptions = {}) => {
      const variant = opts.variant ?? 'curtain'
      const go = () => navigate(to, { replace: opts.replace })
      if (variant === 'none' || typeof window === 'undefined') { go(); return }
      const cur = here.current
      const { url } = splitTo(to, cur.pathname)
      if (url.pathname === cur.pathname && url.search === cur.search) {
        // same page: just move there
        if (url.hash) { if (url.hash !== cur.hash) navigate(to, { replace: true }); else scrollToHash(url.hash) }
        else scrollToHash('')
        return
      }
      void runCurtain(go, url.hash)
    },
    [navigate],
  )
}

export interface TransitionLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  to: string
  variant?: TransitionVariant
  replace?: boolean
}
export const TransitionLink = forwardRef<HTMLAnchorElement, TransitionLinkProps>(function TransitionLink(
  { to, variant, replace, onClick, target, ...rest },
  ref,
) {
  const tnav = useTransitionNavigate()
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (e.defaultPrevented) return
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    if (target && target !== '_self') return
    const { sameOrigin } = splitTo(to)
    if (!sameOrigin) return
    e.preventDefault()
    tnav(to, { variant, replace })
  }
  return <Link ref={ref} to={to} target={target} onClick={handle} {...rest} />
})
