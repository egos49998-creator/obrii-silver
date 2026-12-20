import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import gsap from 'gsap'
import { prefersReducedMotion } from '../lib/device'
import { PlusIcon } from './icons'
import s from './Accordion.module.css'

export function Accordion({ title, children, defaultOpen = false }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const id = useId()
  const panel = useRef<HTMLDivElement>(null)
  const first = useRef(true)

  useLayoutEffect(() => {
    const el = panel.current
    if (!el) return
    if (first.current) {
      first.current = false
      gsap.set(el, { height: open ? 'auto' : 0 })
      return
    }
    const reduced = prefersReducedMotion()
    gsap.killTweensOf(el)
    if (open) {
      gsap.fromTo(el, { height: el.offsetHeight }, { height: 'auto', duration: reduced ? 0 : 0.7, ease: 'expo.out' })
      gsap.fromTo(el.firstElementChild, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: reduced ? 0 : 0.7, delay: 0.08, ease: 'expo.out' })
    } else {
      gsap.to(el, { height: 0, duration: reduced ? 0 : 0.55, ease: 'expo.inOut' })
    }
  }, [open])

  return (
    <div className={`${s.item} ${open ? s.open : ''}`}>
      <h3 className={s.heading}>
        <button type="button" className={s.btn} aria-expanded={open} aria-controls={`${id}-p`} id={`${id}-b`} onClick={() => setOpen((o) => !o)}>
          <span>{title}</span>
          <PlusIcon width={18} height={18} className={s.icon} />
        </button>
      </h3>
      <div ref={panel} id={`${id}-p`} role="region" aria-labelledby={`${id}-b`} className={s.panel} inert={!open}>
        <div className={s.body}>{children}</div>
      </div>
    </div>
  )
}
