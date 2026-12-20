// CONTRACT — owner: animation agent. Reusable motion primitives. Keep names and props; implement freely.
import {
  Children, useEffect, useLayoutEffect, useRef, useState,
  type CSSProperties, type ElementType, type ReactNode,
} from 'react'
import SplitType from 'split-type'
import { gsap, ScrollTrigger, EASE } from './gsap'
import { useGsap } from './useGsap'
import { useApp } from '../lib/appStore'
import { prefersReducedMotion, useFinePointer, useIsMobile, useReducedMotion } from '../lib/device'
import s from './primitives.module.css'

const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ')

/* ============================================================== Magnetic */
/** Element slightly pulled toward the cursor. Wrap a single button/link. */
export function Magnetic({
  children, strength = 0.35, className, radius = 0,
}: { children: ReactNode; strength?: number; className?: string; /** extra px of attraction area around the element */ radius?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inner = useRef<HTMLSpanElement>(null)
  const fine = useFinePointer()
  const reduced = useReducedMotion()

  useGsap(() => {
    const el = ref.current
    const inn = inner.current
    if (!el || !inn || !fine || reduced) return
    type Q = { x: gsap.QuickToFunc; y: gsap.QuickToFunc; ix: gsap.QuickToFunc; iy: gsap.QuickToFunc }
    let q: Q | null = null
    const quick = (): Q => {
      if (q) return q
      gsap.killTweensOf([el, inn])
      q = {
        x: gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3.out' }),
        y: gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3.out' }),
        ix: gsap.quickTo(inn, 'x', { duration: 0.6, ease: 'power3.out' }),
        iy: gsap.quickTo(inn, 'y', { duration: 0.6, ease: 'power3.out' }),
      }
      return q
    }
    let rect: DOMRect | null = null
    let active = false
    const release = () => {
      if (!active) return
      active = false
      rect = null
      q = null
      gsap.killTweensOf([el, inn])
      gsap.to([el, inn], { x: 0, y: 0, duration: 1.1, ease: 'elastic.out(1, 0.35)' })
    }
    const onMove = (e: PointerEvent) => {
      if (!rect) {
        const r = el.getBoundingClientRect()
        // measure the resting box (remove current offset)
        rect = new DOMRect(r.left - (gsap.getProperty(el, 'x') as number), r.top - (gsap.getProperty(el, 'y') as number), r.width, r.height)
      }
      const dx = e.clientX - (rect.left + rect.width / 2)
      const dy = e.clientY - (rect.top + rect.height / 2)
      const inside = Math.abs(dx) < rect.width / 2 + radius && Math.abs(dy) < rect.height / 2 + radius
      if (!inside) return release()
      active = true
      const f = quick()
      f.x(dx * strength); f.y(dy * strength)
      f.ix(dx * strength * 0.35); f.iy(dy * strength * 0.35)
    }
    const onLeave = () => { if (radius === 0) release() }
    const onScroll = () => { rect = null }
    const area: EventTarget = radius > 0 ? window : el
    area.addEventListener('pointermove', onMove as EventListener, { passive: true })
    el.addEventListener('pointerleave', onLeave)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      area.removeEventListener('pointermove', onMove as EventListener)
      el.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('scroll', onScroll)
    }
  }, [fine, reduced, strength, radius], ref)

  return (
    <span ref={ref} className={cx(s.magnetic, className)}>
      <span ref={inner} className={s.magneticInner}>{children}</span>
    </span>
  )
}

/* ============================================================== SplitReveal */
/** Text that reveals by chars / words / lines from darkness. trigger 'mount' plays after preloader; 'scroll' on enter. */
export function SplitReveal({
  as: Tag = 'div', children, type = 'chars', trigger = 'scroll', delay = 0, className, style,
  stagger, duration, start = 'top 85%', lineClassName,
}: {
  as?: ElementType; children: string; type?: 'chars' | 'words' | 'lines'; trigger?: 'mount' | 'scroll'; delay?: number
  className?: string; style?: CSSProperties
  /** seconds between pieces (default: chars .022, words .06, lines .12) */
  stagger?: number
  duration?: number
  /** ScrollTrigger start for trigger='scroll' */
  start?: string
  /** class applied to each animated line/word inner (e.g. 'metal-text' — gradients must live on the moving element) */
  lineClassName?: string
}) {
  const ref = useRef<HTMLElement>(null)
  const loaded = useApp((st) => st.loaded)
  const [played, setPlayed] = useState(false)
  const playedRef = useRef(false)
  const text = children

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const reduced = prefersReducedMotion()
    let split: SplitType | null = null
    let pieces: HTMLElement[] = []
    let tween: gsap.core.Tween | null = null
    let st: ScrollTrigger | null = null
    let lastW = el.offsetWidth

    const doSplit = () => {
      split?.revert()
      split = new SplitType(el, { types: type === 'chars' ? 'lines,words,chars' : type === 'words' ? 'lines,words' : 'lines', tagName: 'span' })
      for (const l of split.lines ?? []) {
        l.classList.add(s.line)
        l.setAttribute('aria-hidden', 'true')
      }
      // the split pieces are hidden from assistive tech; one visually-hidden copy keeps the text readable
      // (aria-label is not allowed on generic elements like span/p)
      const sr = document.createElement('span')
      sr.className = 'sr-only'
      sr.textContent = text
      el.appendChild(sr)
      if (type === 'lines') {
        // wrap each line's content in an inner span that moves inside the mask
        pieces = (split.lines ?? []).map((l) => {
          const i = document.createElement('span')
          i.className = cx(s.piece, s.lineInner, lineClassName)
          while (l.firstChild) i.appendChild(l.firstChild)
          l.appendChild(i)
          return i
        })
      } else if (type === 'words') {
        pieces = split.words ?? []
        pieces.forEach((w) => { w.classList.add(s.piece); if (lineClassName) w.classList.add(lineClassName) })
      } else {
        pieces = split.chars ?? []
        pieces.forEach((c) => c.classList.add(s.piece))
      }
    }

    const hidden = () => (reduced
      ? { opacity: 0 }
      : { yPercent: type === 'lines' ? 105 : 115, opacity: 0, filter: type === 'chars' ? 'blur(8px) brightness(0.35)' : 'blur(5px) brightness(0.35)', rotate: type === 'chars' ? 4 : 0 })
    const shown = { yPercent: 0, opacity: 1, filter: 'blur(0px) brightness(1)', rotate: 0 }

    const play = () => {
      if (playedRef.current) return
      playedRef.current = true
      tween = gsap.to(pieces, reduced
        ? { opacity: 1, duration: 0.6, delay, ease: 'none', onComplete: done }
        : {
          ...shown,
          duration: duration ?? (type === 'chars' ? 1.1 : 1.25),
          ease: EASE.out,
          delay,
          stagger: stagger ?? (type === 'chars' ? 0.022 : type === 'words' ? 0.06 : 0.12),
          onComplete: done,
        })
    }
    const done = () => {
      gsap.set(pieces, { clearProps: 'filter,transform,willChange' })
      setPlayed(true)
    }

    doSplit()
    if (playedRef.current) gsap.set(pieces, { opacity: 1 })
    else gsap.set(pieces, hidden())

    if (!playedRef.current) {
      if (trigger === 'scroll') {
        st = ScrollTrigger.create({ trigger: el, start, once: true, onEnter: play })
      } else if (loaded) play()
    }

    // re-split lines when the width changes (and once fonts are in)
    const resplit = () => {
      const w = el.offsetWidth
      if (Math.abs(w - lastW) < 2) return
      lastW = w
      if (tween?.isActive()) return
      doSplit()
      gsap.set(pieces, playedRef.current ? { opacity: 1 } : hidden())
    }
    const ro = new ResizeObserver(resplit)
    ro.observe(el)
    let cancelled = false
    document.fonts?.ready.then(() => {
      if (cancelled || playedRef.current) return
      doSplit()
      gsap.set(pieces, hidden())
    })

    return () => {
      cancelled = true
      ro.disconnect()
      tween?.kill()
      st?.kill()
      split?.revert()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, type, trigger, loaded])

  return (
    <Tag
      key={text}
      ref={ref}
      className={cx(s.split, className)}
      style={style}
      data-played={played ? '' : undefined}
    >
      {text}
    </Tag>
  )
}

/* ============================================================== RollText */
/** Hover link text: current text slides up, a copy rises from below. Put inside a/button. */
export function RollText({ children, className, stagger = 0.018 }: { children: string; className?: string; stagger?: number }) {
  const chars = Array.from(children)
  return (
    <span className={cx(s.roll, className)}>
      <span className="sr-only">{children}</span>
      <span className={s.rollRow} aria-hidden="true">
        {chars.map((c, i) => (
          <span key={i} className={s.rollChar} style={{ '--d': `${i * stagger}s` } as CSSProperties} data-char={c === ' ' ? '\u00a0' : c}>
            {c === ' ' ? '\u00a0' : c}
          </span>
        ))}
      </span>
    </span>
  )
}

/* ============================================================== Reveal */
type Dir = 'up' | 'down' | 'left' | 'right' | 'center'
const CLIP: Record<Dir, string> = {
  up: 'inset(100% 0% 0% 0%)',
  down: 'inset(0% 0% 100% 0%)',
  left: 'inset(0% 0% 0% 100%)',
  right: 'inset(0% 100% 0% 0%)',
  center: 'inset(50% 50% 50% 50%)',
}
/** clip-path mask reveal on scroll (for images, 3D windows, blocks). */
export function Reveal({
  children, className, style, direction = 'up', delay = 0, duration = 1.4, start = 'top 85%', scale = 1.14, innerClassName,
}: {
  children: ReactNode; className?: string; style?: CSSProperties; direction?: Dir; delay?: number
  duration?: number; start?: string
  /** inner scale before settling to 1 (1 = none) */
  scale?: number
  innerClassName?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  useGsap(() => {
    const el = ref.current!
    if (prefersReducedMotion()) {
      gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.8, ease: 'none', scrollTrigger: { trigger: el, start, once: true } })
      return
    }
    gsap.set(el, { clipPath: CLIP[direction] })
    gsap.set(inner.current, { scale })
    const tl = gsap.timeline({
      delay,
      scrollTrigger: { trigger: el, start, once: true },
      // remove clip/transform afterwards so the block stops creating a stacking context
      onComplete: () => { gsap.set(el, { clearProps: 'clipPath' }); gsap.set(inner.current, { clearProps: 'transform' }) },
    })
    tl.to(el, { clipPath: 'inset(0% 0% 0% 0%)', duration, ease: EASE.inOut }, 0)
      .to(inner.current, { scale: 1, duration: duration * 1.25, ease: EASE.out }, 0)
  }, [direction, delay, duration, start, scale], ref)
  return (
    <div ref={ref} className={cx(s.reveal, className)} style={style}>
      <div ref={inner} className={cx(s.revealInner, innerClassName)}>{children}</div>
    </div>
  )
}

/* ============================================================== Parallax */
/** Scroll parallax. speed: -1..1 (fraction of viewport travel). */
export function Parallax({ children, speed = 0.15, className, style }: { children: ReactNode; speed?: number; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null)
  useGsap(() => {
    if (prefersReducedMotion() || speed === 0) return
    const el = ref.current!
    gsap.fromTo(el,
      { y: () => window.innerHeight * speed * 0.5 },
      {
        y: () => -window.innerHeight * speed * 0.5,
        ease: 'none',
        scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true, invalidateOnRefresh: true },
      })
  }, [speed], ref)
  return <div ref={ref} className={className} style={style}>{children}</div>
}

/* ============================================================== Marquee */
/** Infinite marquee; accelerates with scroll velocity and flips direction with scroll direction. */
export function Marquee({
  children, baseSpeed = 1, className, groupClassName, reverse = false, pauseOnHover = false,
}: {
  children: ReactNode; baseSpeed?: number; className?: string
  /** class for each repeated group (use it for gap between repeats: padding-right) */
  groupClassName?: string
  reverse?: boolean
  pauseOnHover?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const [copies, setCopies] = useState(2)
  const reduced = useReducedMotion()

  // enough copies to cover 2x the viewport width
  useLayoutEffect(() => {
    const measure = () => {
      const g = track.current?.firstElementChild as HTMLElement | null
      if (!g || !ref.current) return
      const w = g.offsetWidth || 1
      const need = Math.max(2, Math.ceil(ref.current.offsetWidth / w) + 1)
      setCopies((c) => (c === need ? c : need))
    }
    measure()
    const ro = new ResizeObserver(measure)
    if (ref.current) ro.observe(ref.current)
    if (track.current?.firstElementChild) ro.observe(track.current.firstElementChild)
    return () => ro.disconnect()
  }, [children])

  useEffect(() => {
    const el = ref.current!
    const tr = track.current!
    if (reduced) { gsap.set(tr, { x: 0 }); return }
    const setX = gsap.quickSetter(tr, 'x', 'px')
    let x = 0
    let dir = reverse ? 1 : -1
    let boost = 0
    let lastY = window.scrollY
    let visible = true
    let hover = false
    let hoverK = 1
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
    io.observe(el)
    const tick = (_t: number, dt: number) => {
      const y = window.scrollY
      const dy = y - lastY
      lastY = y
      if (Math.abs(dy) > 0.5) {
        dir = (dy > 0 ? -1 : 1) * (reverse ? -1 : 1)
        boost = Math.min(Math.max(boost, Math.abs(dy) * 0.35), 14)
      }
      boost += (0 - boost) * 0.06
      hoverK += ((pauseOnHover && hover ? 0 : 1) - hoverK) * 0.08
      if (!visible) return
      const w = (tr.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0
      if (!w) return
      x += dir * baseSpeed * (1 + boost) * hoverK * (dt / 16.67) * 0.9
      x = ((x % w) - w) % w // keep in (-w, 0]
      setX(x)
    }
    const onEnter = () => { hover = true }
    const onLeave = () => { hover = false }
    el.addEventListener('pointerenter', onEnter)
    el.addEventListener('pointerleave', onLeave)
    gsap.ticker.add(tick)
    return () => {
      gsap.ticker.remove(tick)
      io.disconnect()
      el.removeEventListener('pointerenter', onEnter)
      el.removeEventListener('pointerleave', onLeave)
    }
  }, [baseSpeed, reverse, pauseOnHover, reduced])

  return (
    <div ref={ref} className={cx(s.marquee, className)}>
      <div ref={track} className={s.marqueeTrack}>
        {Array.from({ length: copies }, (_, i) => (
          <div key={i} className={cx(s.marqueeGroup, groupClassName)} aria-hidden={i > 0 ? true : undefined}>
            {children}
          </div>
        ))}
      </div>
    </div>
  )
}

/* ============================================================== HorizontalScroll */
/** Pinned horizontal scroll on desktop; native swipe with scroll-snap on mobile / reduced motion. */
export function HorizontalScroll({
  children, className, trackClassName, speed = 1, onProgress, style,
}: {
  children: ReactNode; className?: string; trackClassName?: string
  /** vertical scroll distance multiplier (1 = equal to horizontal overflow) */
  speed?: number
  onProgress?: (p: number) => void
  style?: CSSProperties
}) {
  const ref = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const mobile = useIsMobile()
  const reduced = useReducedMotion()
  const native = mobile || reduced
  const cb = useRef(onProgress)
  cb.current = onProgress

  useGsap(() => {
    const el = ref.current!
    const tr = track.current!
    const setP = (p: number) => {
      el.style.setProperty('--hs-progress', p.toFixed(4))
      cb.current?.(p)
    }
    setP(0)
    if (native) {
      const onScroll = () => {
        const max = tr.scrollWidth - tr.clientWidth
        setP(max > 0 ? tr.scrollLeft / max : 0)
      }
      tr.addEventListener('scroll', onScroll, { passive: true })
      return () => tr.removeEventListener('scroll', onScroll)
    }
    const distance = () => Math.max(0, tr.scrollWidth - el.clientWidth)
    gsap.to(tr, {
      x: () => -distance(),
      ease: 'none',
      scrollTrigger: {
        trigger: el,
        start: 'top top',
        end: () => `+=${distance() * speed}`,
        pin: true,
        scrub: 0.6,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => setP(self.progress),
      },
    })
  }, [native, speed], ref)

  return (
    <div ref={ref} className={cx(s.hs, native && s.hsNative, className)} style={style} data-native={native ? '' : undefined}>
      <div ref={track} className={cx(s.hsTrack, trackClassName)}>
        {Children.toArray(children)}
      </div>
    </div>
  )
}

/* ============================================================== AnimatedNumber */
/** Number that tweens to its new value (cart totals). */
export function AnimatedNumber({
  value, format = (n: number) => String(Math.round(n)), className, duration = 0.9,
}: { value: number; format?: (n: number) => string; className?: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const fmt = useRef(format)
  fmt.current = format
  const state = useRef({ v: value })

  useLayoutEffect(() => {
    const el = ref.current!
    const o = state.current
    if (prefersReducedMotion() || o.v === value) {
      o.v = value
      el.textContent = fmt.current(value)
      return
    }
    const tw = gsap.to(o, {
      v: value,
      duration,
      ease: 'power3.out',
      onUpdate: () => { el.textContent = fmt.current(o.v) },
      onComplete: () => { el.textContent = fmt.current(value) },
    })
    return () => { tw.kill() }
  }, [value, duration])

  return (
    <span className={cx(s.number, className)}>
      <span ref={ref} aria-hidden="true" />
      <span className="sr-only">{format(value)}</span>
    </span>
  )
}
