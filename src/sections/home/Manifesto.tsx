// owner: content agent. Long brand phrase; every word lights from ash to silver as you scroll.
import { useEffect, useMemo, useRef } from 'react'
import { useT } from '../../i18n'
import { prefersReducedMotion } from '../../lib/device'
import { DustField } from '../../three/DustField'
import { gsap } from './gsap'
import s from './Manifesto.module.css'

export function Manifesto() {
  const { t, lang } = useT()
  const root = useRef<HTMLElement>(null)
  const text = t('home.manifesto.text')
  const words = useMemo(
    () => text.split(/\s+/).map((w) => ({ w: w.replace(/\*/g, ''), em: w.includes('*') })),
    [text],
  )

  useEffect(() => {
    const el = root.current
    if (!el) return
    const ctx = gsap.context(() => {
      const ws = el.querySelectorAll<HTMLElement>('[data-word]')
      if (prefersReducedMotion()) { gsap.set(ws, { '--lit': 1 }); return }
      gsap.fromTo(
        ws,
        { '--lit': 0 },
        {
          '--lit': 1,
          ease: 'none',
          stagger: 0.12,
          scrollTrigger: { trigger: el.querySelector('[data-text]'), start: 'top 78%', end: 'bottom 42%', scrub: 0.6 },
        },
      )
      gsap.fromTo(
        el.querySelector('[data-rule]'),
        { scaleX: 0 },
        { scaleX: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 60%', scrub: true } },
      )
    }, el)
    return () => ctx.revert()
  }, [lang])

  return (
    <section ref={root} className={s.manifesto} aria-labelledby="manifesto-label">
      <DustField className={s.dust} density={1.2} />
      <div className={`${s.inner} over`}>
        <p id="manifesto-label" className={`${s.label} eyebrow`}>
          <span className={s.idx}>(01)</span> {t('home.manifesto.eyebrow')}
        </p>
        <p className={s.text} data-text>
          {words.map(({ w, em }, i) => (
            <span key={`${lang}${i}`} data-word className={em ? s.em : undefined}>{w}{' '}</span>
          ))}
        </p>
        <div className={s.foot}>
          <span className={s.rule} data-rule aria-hidden="true" />
          <p className={`${s.sign} serif italic`}>{t('home.manifesto.sign')}</p>
        </div>
      </div>
    </section>
  )
}
