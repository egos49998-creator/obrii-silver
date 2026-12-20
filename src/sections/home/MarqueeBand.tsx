// owner: content agent. Huge serif words, outline/filled alternation, skewing with scroll velocity.
import { useEffect, useRef } from 'react'
import { useT } from '../../i18n'
import { prefersReducedMotion } from '../../lib/device'
import { Marquee } from '../../motion/primitives'
import { RingMark } from '../../components/RingMark'
import { gsap, ScrollTrigger } from './gsap'
import s from './MarqueeBand.module.css'

export function MarqueeBand() {
  const { t } = useT()
  const root = useRef<HTMLElement>(null)
  const rowA = ['a', 'b', 'c', 'd'].map((k) => t(`home.marquee.${k}`))
  const rowB = ['d', 'e', 'f', 'b'].map((k) => t(`home.marquee.${k}`))

  useEffect(() => {
    const el = root.current
    if (!el || prefersReducedMotion()) return
    const rows = el.querySelectorAll<HTMLElement>('[data-row]')
    const skew = rows.length ? gsap.quickTo(rows, 'skewX', { duration: 0.6, ease: 'power3.out' }) : null
    let tid = 0
    const st = ScrollTrigger.create({
      trigger: el,
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: (self) => {
        const v = gsap.utils.clamp(-14, 14, self.getVelocity() / -160)
        skew?.(v)
        window.clearTimeout(tid)
        tid = window.setTimeout(() => skew?.(0), 140)
      },
    })
    return () => { st.kill(); window.clearTimeout(tid) }
  }, [])

  const renderRow = (words: string[], offset: number) => (
    <span className={s.row}>
      {words.concat(words).map((w, i) => (
        <span key={i} className={s.item}>
          <span className={(i + offset) % 2 ? s.outline : `${s.filled} metal-text`}>{w}</span>
          <RingMark className={s.sep} size={40} />
        </span>
      ))}
    </span>
  )

  return (
    <section ref={root} className={s.band} aria-label={rowA.join(' · ')}>
      <div className={s.rowWrap} data-row aria-hidden="true">
        <Marquee baseSpeed={1} className={s.marquee}>{renderRow(rowA, 0)}</Marquee>
      </div>
      <div className={`${s.rowWrap} ${s.second}`} data-row aria-hidden="true">
        <Marquee baseSpeed={-0.7} className={s.marquee}>{renderRow(rowB, 1)}</Marquee>
      </div>
    </section>
  )
}
