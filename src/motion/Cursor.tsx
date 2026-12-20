// CONTRACT — owner: animation agent. Glowing dot + ring. Ring stretches over a/button/[data-cursor] and shows the label
// from the closest [data-cursor="Label"] ancestor. Only on fine pointers; adds html.has-custom-cursor.
import { useLayoutEffect, useRef } from 'react'
import { gsap } from './gsap'
import { useFinePointer, prefersReducedMotion } from '../lib/device'
import s from './Cursor.module.css'

const INTERACTIVE = 'a[href], button, [role="button"], label[for], select, summary, [data-cursor]'
const TEXT_INPUT = 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="button"]):not([type="submit"]), textarea, [contenteditable=""], [contenteditable="true"]'

function CursorImpl() {
  const root = useRef<HTMLDivElement>(null)
  const dot = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const shape = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const html = document.documentElement
    html.classList.add('has-custom-cursor')
    const el = root.current!
    const reduced = prefersReducedMotion()
    let state = ''
    let visible = false
    let mx = -100
    let my = -100
    let lastX = -100
    let lastY = -100

    const ctx = gsap.context(() => {
      gsap.set([dot.current, ring.current], { xPercent: -50, yPercent: -50, x: -100, y: -100 })
    }, el)
    const dx = gsap.quickTo(dot.current, 'x', { duration: reduced ? 0.01 : 0.12, ease: 'power3.out' })
    const dy = gsap.quickTo(dot.current, 'y', { duration: reduced ? 0.01 : 0.12, ease: 'power3.out' })
    const rx = gsap.quickTo(ring.current, 'x', { duration: reduced ? 0.05 : 0.55, ease: 'power3.out' })
    const ry = gsap.quickTo(ring.current, 'y', { duration: reduced ? 0.05 : 0.55, ease: 'power3.out' })
    const sRot = gsap.quickSetter(shape.current, 'rotation', 'deg')
    const sScaleX = gsap.quickSetter(shape.current, 'scaleX')
    const sScaleY = gsap.quickSetter(shape.current, 'scaleY')
    let stretch = 0

    const setState = (next: string, text = '') => {
      if (next === state && (next !== 'label' || label.current!.textContent === text)) return
      state = next
      el.dataset.state = next
      if (next === 'label') {
        label.current!.textContent = text
        const w = label.current!.offsetWidth
        shape.current!.style.setProperty('--pill-w', `${Math.max(64, w + 36)}px`)
      }
    }

    const show = (v: boolean) => {
      if (v === visible) return
      visible = v
      el.dataset.visible = v ? '1' : '0'
    }

    const resolve = (target: EventTarget | null) => {
      const t = target instanceof Element ? target : null
      if (!t) return setState('')
      if (t.closest(TEXT_INPUT)) return setState('text')
      const labelled = t.closest<HTMLElement>('[data-cursor]')
      if (labelled) {
        const text = labelled.dataset.cursor?.trim() ?? ''
        return text ? setState('label', text) : setState('hover')
      }
      if (t.closest(INTERACTIVE)) return setState('hover')
      setState('')
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return
      mx = e.clientX
      my = e.clientY
      if (!visible) {
        gsap.set([dot.current, ring.current], { x: mx, y: my })
        lastX = mx
        lastY = my
      }
      dx(mx); dy(my); rx(mx); ry(my)
      show(true)
    }
    const onOver = (e: PointerEvent) => resolve(e.target)
    const onLeave = (e: MouseEvent) => { if (!e.relatedTarget) show(false) }
    const onDown = () => { el.dataset.down = '1' }
    const onUp = () => { delete el.dataset.down }
    const onBlur = () => show(false)
    // re-resolve after scroll (element under a still pointer changes)
    const onScroll = () => { if (visible) resolve(document.elementFromPoint(mx, my)) }

    // velocity stretch, evaluated on the ticker (no layout reads)
    const tick = () => {
      const vx = mx - lastX
      const vy = my - lastY
      lastX += vx * 0.35
      lastY += vy * 0.35
      const speed = Math.min(Math.hypot(vx, vy), 260)
      const target = state === 'label' || reduced ? 0 : speed / 260
      stretch += (target - stretch) * 0.18
      if (stretch < 0.002) stretch = 0
      sScaleX(1 + stretch * 0.45)
      sScaleY(1 - stretch * 0.22)
      if (speed > 1.5 && state !== 'label') sRot((Math.atan2(vy, vx) * 180) / Math.PI)
      else if (state === 'label') sRot(0)
    }
    gsap.ticker.add(tick)

    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerover', onOver, { passive: true })
    document.documentElement.addEventListener('mouseleave', onLeave)
    window.addEventListener('pointerdown', onDown, { passive: true })
    window.addEventListener('pointerup', onUp, { passive: true })
    window.addEventListener('blur', onBlur)
    window.addEventListener('scroll', onScroll, { passive: true })

    return () => {
      html.classList.remove('has-custom-cursor')
      gsap.ticker.remove(tick)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerover', onOver)
      document.documentElement.removeEventListener('mouseleave', onLeave)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('scroll', onScroll)
      ctx.revert()
    }
  }, [])

  return (
    <div ref={root} className={s.root} data-visible="0" aria-hidden="true">
      <div ref={ring} className={s.ring}>
        <div ref={shape} className={s.shape} />
        <span ref={label} className={s.label} />
      </div>
      <div ref={dot} className={s.dot} />
    </div>
  )
}

export function Cursor() {
  const fine = useFinePointer()
  return fine ? <CursorImpl /> : null
}
