// owner: content agent. Pinned (sticky) exploded ring; labels follow projected part anchors and appear in sequence.
import { useCallback, useEffect, useRef, type CSSProperties } from 'react'
import { useT } from '../../i18n'
import { prefersReducedMotion, useIsMobile } from '../../lib/device'
import { ExplodedRing } from '../../three/ExplodedRing'
import { ScrollTrigger } from './gsap'
import s from './Exploded.module.css'

const PARTS = ['metal', 'engraving', 'polish', 'hallmark'] as const
/** progress windows in which each label is lit (0 = assembled, 0.5 = fully exploded, 1 = assembled again) */
const WINDOWS: [number, number][] = [[0.1, 0.78], [0.18, 0.74], [0.26, 0.7], [0.34, 0.66]]

export function Exploded() {
  const { t } = useT()
  const isMobile = useIsMobile()
  const root = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const progressRef = useRef(0)
  const labelRefs = useRef<(HTMLDivElement | null)[]>([])
  const barRef = useRef<HTMLSpanElement>(null)
  const attached = useRef(false)
  const labelsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = root.current
    if (!el) return
    const apply = (p: number) => {
      progressRef.current = p
      if (barRef.current) barRef.current.style.transform = `scaleY(${p.toFixed(4)})`
      labelRefs.current.forEach((lab, i) => {
        if (!lab) return
        const [a, b] = WINDOWS[i]
        lab.toggleAttribute('data-on', p >= a && p <= b)
      })
      stage.current?.style.setProperty('--p', p.toFixed(4))
    }
    if (prefersReducedMotion()) {
      // a calm static state: exploded, every label visible
      apply(0.5)
      return
    }
    const st = ScrollTrigger.create({
      trigger: el,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onUpdate: (self) => apply(self.progress),
    })
    apply(st.progress)
    return () => st.kill()
  }, [])

  // anchors from the 3D layer: move labels directly, no React re-render per frame
  const onParts = useCallback((pts: { x: number; y: number }[]) => {
    if (isMobile) return
    if (!attached.current) {
      attached.current = true
      stage.current?.setAttribute('data-attached', '')
    }
    const w = labelsRef.current?.clientWidth ?? 0
    // anchors on the right half get their copy to the right (and vice versa), so text never covers the ring
    const sides = pts.map((pt) => (pt.x >= w * 0.5 ? 'right' : 'left'))
    // every copy on one side shares a column (aligned, clear of the widest part) ...
    const minLead = Math.min(300, Math.max(96, w * 0.2)) // wide enough to clear the flying "925" plate
    const rightCol = Math.max(-Infinity, ...pts.filter((_, i) => sides[i] === 'right').map((p) => p.x)) + minLead
    const leftCol = Math.min(Infinity, ...pts.filter((_, i) => sides[i] === 'left').map((p) => p.x)) - minLead
    // ... and copies keep a minimum vertical distance, so neighbours never overlap while the ring is opening
    const dy = new Array<number>(pts.length).fill(0)
    for (const side of ['left', 'right'] as const) {
      let prev = -Infinity
      pts
        .map((pt, i) => ({ y: pt.y, i }))
        .filter(({ i }) => sides[i] === side)
        .sort((a, b) => a.y - b.y)
        .forEach(({ y, i }) => {
          const h = labelRefs.current[i]?.querySelector<HTMLElement>('[data-copy]')?.offsetHeight ?? 110
          const top = Math.max(y, prev + h * 0.5 + 18)
          dy[i] = top - y
          prev = top + h * 0.5
        })
    }
    pts.forEach((pt, i) => {
      const lab = labelRefs.current[i]
      if (!lab) return
      lab.style.transform = `translate3d(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px, 0)`
      const lead = sides[i] === 'right' ? rightCol - pt.x : pt.x - leftCol
      lab.style.setProperty('--lead', `${lead.toFixed(1)}px`)
      lab.style.setProperty('--dy', `${dy[i].toFixed(1)}px`)
      if (lab.dataset.side !== sides[i]) lab.dataset.side = sides[i]
    })
  }, [isMobile])

  useEffect(() => {
    if (isMobile && stage.current) {
      attached.current = false
      stage.current.removeAttribute('data-attached')
      labelRefs.current.forEach((l) => l && (l.style.transform = ''))
    }
  }, [isMobile])

  return (
    <section ref={root} className={s.exploded} aria-labelledby="exploded-title">
      {/* sticky stage sits above the canvas (z over) with a transparent background, so labels stay readable over the ring */}
      <div ref={stage} className={s.stage}>
        <header className={s.head}>
          <p className="eyebrow"><span className={s.idx}>(04)</span> {t('home.exploded.eyebrow')}</p>
          <h2 id="exploded-title" className={s.title}>
            <span>{t('home.exploded.title1')}</span>
            <em>{t('home.exploded.title2')}</em>
          </h2>
        </header>

        <div className={s.ringBox}>
          <ExplodedRing progressRef={progressRef} onPartsProjected={onParts} className={s.ring} />
          <div ref={labelsRef} className={s.labels}>
            {PARTS.map((k, i) => (
              <div key={k} ref={(n) => { labelRefs.current[i] = n }} className={s.label} data-side={i % 2 ? 'right' : 'left'} style={{ '--i': i } as CSSProperties}>
                <span className={s.dot} aria-hidden="true" />
                <span className={s.leader} aria-hidden="true" />
                <div className={s.copy} data-copy>
                  <p className={s.labelNum}>{`0${i + 1}`}</p>
                  <h3 className={s.labelTitle}>{t(`home.exploded.parts.${k}.t`)}</h3>
                  <p className={s.labelText}>{t(`home.exploded.parts.${k}.d`)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className={s.meter} aria-hidden="true">
          <span className={s.meterTrack}><span ref={barRef} className={s.meterFill} /></span>
          <span className={`${s.hint} eyebrow`}>{t('home.exploded.hint')}</span>
        </div>
      </div>
    </section>
  )
}
