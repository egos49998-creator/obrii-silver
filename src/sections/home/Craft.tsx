// owner: content agent. Full-screen molten silver (or client video) with the 14-hours statement, then three facts.
import { useEffect, useRef, useState } from 'react'
import { useT } from '../../i18n'
import { prefersReducedMotion } from '../../lib/device'
import { VideoSlot } from '../../components/VideoSlot'
import { AnimatedNumber } from '../../motion/primitives'
import { MoltenSilverShader } from '../../three/MoltenSilverShader'
import { gsap } from './gsap'
import s from './Craft.module.css'

function Fact({ k, className }: { k: 'a' | 'b' | 'c'; className?: string }) {
  const { t } = useT()
  const target = Number(t(`home.craft.facts.${k}.num`))
  const [value, setValue] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (prefersReducedMotion()) { setValue(target); return }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setValue(target); io.disconnect() } }, { threshold: 0.4 })
    io.observe(el)
    return () => io.disconnect()
  }, [target])
  return (
    <div ref={ref} className={`${s.fact} ${className ?? ''}`} data-fact>
      <p className={s.factNum}>
        <AnimatedNumber value={value} className={s.factValue} />
        <span className={s.factUnit}>{t(`home.craft.facts.${k}.unit`)}</span>
      </p>
      <p className={s.factText}>{t(`home.craft.facts.${k}.text`)}</p>
    </div>
  )
}

export function Craft() {
  const { t, lang } = useT()
  const root = useRef<HTMLElement>(null)

  useEffect(() => {
    const el = root.current
    if (!el) return
    const ctx = gsap.context(() => {
      const lines = el.querySelectorAll('[data-line]')
      if (prefersReducedMotion()) { gsap.set(lines, { yPercent: 0, opacity: 1 }); return }
      gsap.fromTo(
        lines,
        { yPercent: 110, opacity: 0, rotate: 2 },
        {
          yPercent: 0,
          opacity: 1,
          rotate: 0,
          duration: 1.5,
          ease: 'expo.out',
          stagger: 0.16,
          scrollTrigger: { trigger: el.querySelector('[data-headline]'), start: 'top 70%', toggleActions: 'play none none reverse' },
        },
      )
      // stage drifts slightly slower than the page: depth
      gsap.fromTo(el.querySelector('[data-headline]'), { y: 60 }, {
        y: -60, ease: 'none',
        scrollTrigger: { trigger: el.querySelector('[data-stage]'), start: 'top bottom', end: 'bottom top', scrub: true },
      })
      el.querySelectorAll('[data-fact]').forEach((f, i) => {
        gsap.fromTo(f, { y: 80 + i * 30, opacity: 0 }, {
          y: 0, opacity: 1, ease: 'power2.out',
          scrollTrigger: { trigger: f, start: 'top 95%', end: 'top 55%', scrub: 0.8 },
        })
      })
      gsap.fromTo(el.querySelector('[data-quote]'), { clipPath: 'inset(0 100% 0 0)' }, {
        clipPath: 'inset(0 0% 0 0)', ease: 'none',
        scrollTrigger: { trigger: el.querySelector('[data-quote]'), start: 'top 85%', end: 'top 45%', scrub: true },
      })
    }, el)
    return () => ctx.revert()
  }, [lang])

  return (
    <section id="craft" ref={root} className={s.craft} aria-labelledby="craft-title">
      <div className={s.stage} data-stage>
        <VideoSlot src="/video/craft.mp4" fallback={<MoltenSilverShader />} className={s.video} above3D />
        <div className={`${s.veil} over`} aria-hidden="true" />
        <div className={`${s.headline} over`} data-headline>
          <p className={`${s.eyebrow} eyebrow`}><span className={s.idx}>(03)</span> {t('home.craft.eyebrow')}</p>
          <h2 id="craft-title" className={s.title}>
            <span className={s.mask}><span data-line className={s.l1}>{t('home.craft.line1')}</span></span>
            <span className={s.mask}><span data-line className={`${s.l2} metal-text`}>{t('home.craft.line2')}</span></span>
            <span className={s.mask}><span data-line className={s.l3}>{t('home.craft.line3')}</span></span>
          </h2>
        </div>
      </div>

      <div className={s.facts}>
        <Fact k="a" className={s.fa} />
        <blockquote className={s.quote} data-quote>
          <p>{t('home.craft.quote')}</p>
        </blockquote>
        <Fact k="b" className={s.fb} />
        <Fact k="c" className={s.fc} />
      </div>
    </section>
  )
}
