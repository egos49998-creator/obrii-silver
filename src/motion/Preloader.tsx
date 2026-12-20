// CONTRACT — owner: animation agent. Horizon line fills with a 0–100 counter, bends into a ring, screen opens.
// Calls onComplete exactly once when the page is revealed.
import { useId, useLayoutEffect, useRef } from 'react'
import { gsap, EASE } from './gsap'
import { lockScroll } from './SmoothScroll'
import { prefersReducedMotion } from '../lib/device'
import { useT } from '../i18n'
import s from './Preloader.module.css'

/* geometry in viewBox units */
const VB = 600
const C = VB / 2
const L = 560 // line length == final ring circumference
const R = L / (2 * Math.PI)
const N = 180

/** Arc of constant length L. k=0: straight horizon, k=1: closed ring centred at (C, C). */
function arcPath(k: number) {
  if (k < 0.0005) return `M${C - L / 2} ${C}L${C + L / 2} ${C}`
  const theta = k * Math.PI * 2
  const r = L / theta
  const y0 = C + R * k // midpoint drifts down so the final ring is centred on the horizon
  let d = ''
  for (let i = 0; i <= N; i++) {
    const phi = -theta / 2 + (theta * i) / N
    const x = C + r * Math.sin(phi)
    const y = y0 - r * (1 - Math.cos(phi))
    d += `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`
  }
  return d
}

const MIN_DURATION = 2.4
const MAX_WAIT = 7

function Stage({ hint, brand }: { hint: string; brand: string }) {
  const d0 = arcPath(0)
  const uid = useId().replace(/:/g, '')
  const grad = `pl-metal-${uid}`
  const blur = `pl-glow-${uid}`
  return (
    <div className={s.stage}>
      <div className={s.moon} data-pl="moon" />
      <svg className={s.svg} viewBox={`0 0 ${VB} ${VB}`} fill="none">
        <defs>
          <linearGradient id={grad} x1={C - L / 2} y1="0" x2={C + L / 2} y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" style={{ stopColor: 'var(--c-silver-700)' }} />
            <stop offset="0.45" style={{ stopColor: 'var(--c-silver-100)' }} />
            <stop offset="0.62" style={{ stopColor: 'var(--c-silver-300)' }} />
            <stop offset="1" style={{ stopColor: 'var(--c-silver-100)' }} />
          </linearGradient>
          <filter id={blur} filterUnits="userSpaceOnUse" x="0" y="0" width={VB} height={VB}>
            <feGaussianBlur stdDeviation="6" />
          </filter>
        </defs>
        <path data-pl="path" className={s.track} d={d0} />
        <path data-pl="path" data-pl-fill className={s.glowPath} d={d0} filter={`url(#${blur})`} strokeDasharray={L} strokeDashoffset={L} />
        <path data-pl="path" data-pl-fill className={s.fill} stroke={`url(#${grad})`} d={d0} strokeDasharray={L} strokeDashoffset={L} />
      </svg>
      <div className={s.meta} data-pl="meta">
        <span className={`eyebrow ${s.brand}`}>{brand}</span>
        <span className={s.count} data-pl="count">0</span>
        <span className={`eyebrow ${s.hint}`}>{hint}</span>
      </div>
    </div>
  )
}

export function Preloader({ onComplete }: { onComplete: () => void }) {
  const { t } = useT()
  const root = useRef<HTMLDivElement>(null)
  const cb = useRef(onComplete)
  cb.current = onComplete
  const done = useRef(false)

  useLayoutEffect(() => {
    const el = root.current!
    const unlock = lockScroll()
    const finish = () => {
      unlock()
      if (done.current) return
      done.current = true
      cb.current()
    }
    const q = (sel: string) => Array.from(el.querySelectorAll<HTMLElement | SVGElement>(`[data-pl${sel}]`))
    const paths = q('="path"') as SVGPathElement[]
    const fills = q('-fill') as SVGPathElement[]
    const counts = q('="count"')
    const svg = el.querySelector('svg')!
    const setUnits = () => el.style.setProperty('--u', String(VB / (svg.getBoundingClientRect().width || VB)))
    setUnits()
    window.addEventListener('resize', setUnits)

    /* real loading signals */
    const sig = { fonts: false, load: document.readyState === 'complete' }
    if (document.fonts) document.fonts.ready.then(() => { sig.fonts = true })
    else sig.fonts = true
    const onLoad = () => { sig.load = true }
    window.addEventListener('load', onLoad)

    let tick: (() => void) | null = null
    let finaleTl: gsap.core.Timeline | null = null

    /* The opening runs on a detached clone so onComplete can fire as the horizon parts:
       the app unmounts us right away and the hero intro plays while the halves slide apart. */
    const open = () => {
      const ghost = el.cloneNode(true) as HTMLElement
      ghost.removeAttribute('role')
      ghost.setAttribute('aria-hidden', 'true')
      ghost.style.pointerEvents = 'none'
      document.body.appendChild(ghost)
      const gh = ghost.querySelectorAll(`.${s.half}`)
      gsap.timeline({ defaults: { ease: EASE.inOut }, onComplete: () => ghost.remove() })
        .to(gh[0], { yPercent: -101, duration: 1.15 }, 0)
        .to(gh[1], { yPercent: 101, duration: 1.15 }, 0)
        .to(ghost.querySelectorAll('[data-pl="moon"]'), { opacity: 0, duration: 0.6, ease: 'power1.in' }, 0.25)
      el.style.visibility = 'hidden'
      finish()
    }
    const ctx = gsap.context(() => {
      if (prefersReducedMotion()) {
        gsap.set(fills, { strokeDashoffset: 0 })
        counts.forEach((c) => (c.textContent = '100'))
        const t0 = performance.now()
        tick = () => {
          if (!(sig.fonts || performance.now() - t0 > 1000)) return
          gsap.ticker.remove(tick!)
          tick = null
          gsap.to(el, { opacity: 0, duration: 0.5, delay: 0.2, ease: 'none', onComplete: finish })
        }
        gsap.ticker.add(tick)
        return
      }

      const start = performance.now()
      const ease = gsap.parseEase('power2.inOut')
      let shown = 0
      let lastN = -1
      const render = (p: number) => {
        const n = Math.round(p * 100)
        if (n !== lastN) {
          lastN = n
          counts.forEach((c) => (c.textContent = String(n)))
          el.setAttribute('aria-valuenow', String(n))
        }
        fills.forEach((f) => f.setAttribute('stroke-dashoffset', String(L * (1 - p))))
      }
      tick = () => {
        const elapsed = (performance.now() - start) / 1000
        const real = (+sig.fonts + +sig.load) / 2
        const ready = real === 1 || elapsed > MAX_WAIT
        const cap = ready ? 1 : 0.55 + 0.3 * real + Math.min(0.08, elapsed * 0.012)
        const target = Math.min(ease(Math.min(1, elapsed / MIN_DURATION)), cap)
        shown += (target - shown) * 0.14
        if (target >= 1 && shown > 0.996) shown = 1
        render(shown)
        if (shown === 1) {
          gsap.ticker.remove(tick!)
          tick = null
          finale()
        }
      }
      gsap.ticker.add(tick)

      const finale = () => {
        const bend = { k: 0 }
        gsap.set(el, { '--fsw': 1.25 })
        const tl = gsap.timeline({ defaults: { ease: EASE.inOut } })
        tl.to(q('="meta"'), { opacity: 0, y: (i) => (i ? -8 : 8), duration: 0.45, ease: 'power2.in' }, 0.1)
          .to(bend, {
            k: 1,
            duration: 1.1,
            ease: 'power3.inOut',
            onUpdate: () => {
              const d = arcPath(bend.k)
              paths.forEach((p) => p.setAttribute('d', d))
            },
          }, 0.15)
          // ring flares with moonlight
          .to(q('="moon"'), { opacity: 1, scale: 1, duration: 0.45, ease: 'power2.out' }, 0.95)
          .to(el, { '--fsw': 2.2, duration: 0.35, ease: 'power2.out' }, 1.0)
          .to(q('="moon"'), { opacity: 0.45, scale: 1.2, duration: 0.9, ease: 'power2.inOut' }, 1.4)
          .to(el, { '--fsw': 1.4, duration: 0.7 }, 1.35)
          // the screen opens along the horizon
          .add(open, 1.6)
        finaleTl = tl
      }
    }, el)

    return () => {
      if (tick) gsap.ticker.remove(tick)
      finaleTl?.kill()
      window.removeEventListener('load', onLoad)
      window.removeEventListener('resize', setUnits)
      ctx.revert()
      unlock()
    }
  }, [])

  return (
    <div ref={root} className={s.root} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0} aria-label={t('common.preloader.label')} aria-busy="true">
      <div className={`${s.half} ${s.top}`}>
        <Stage hint={t('common.preloader.hint')} brand={t('common.brandLatin')} />
      </div>
      <div className={`${s.half} ${s.bottom}`} aria-hidden="true">
        <Stage hint={t('common.preloader.hint')} brand={t('common.brandLatin')} />
      </div>
    </div>
  )
}
