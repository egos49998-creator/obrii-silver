// owner: content agent. Full-viewport hero: HeroRing woven through the giant brand word.
import { useEffect, useRef } from 'react'
import { useT } from '../../i18n'
import { useApp } from '../../lib/appStore'
import { prefersReducedMotion } from '../../lib/device'
import { HeroRing } from '../../three/HeroRing'
import { VideoSlot } from '../../components/VideoSlot'
import { gsap, ScrollTrigger } from './gsap'
import s from './Hero.module.css'

/** letters drawn IN FRONT of the ring (the rest pass behind it) */
const FRONT = new Set([1, 3])

export function Hero() {
  const { t } = useT()
  const loaded = useApp((st) => st.loaded)
  const root = useRef<HTMLElement>(null)
  const word = t('common.brand')
  const letters = Array.from(word)

  // intro: letters rise out of darkness, both layers in lockstep
  useEffect(() => {
    const el = root.current
    if (!el || !loaded) return
    const ctx = gsap.context(() => {
      const chars = el.querySelectorAll<HTMLElement>('[data-letter]')
      const rest = el.querySelectorAll<HTMLElement>('[data-intro]')
      if (prefersReducedMotion()) {
        gsap.set([chars, rest], { opacity: 1, clearProps: 'filter,transform' })
        return
      }
      const tl = gsap.timeline({ delay: 0.25 })
      tl.fromTo(
        chars,
        { opacity: 0, yPercent: 38, filter: 'blur(18px)' },
        {
          opacity: 1,
          yPercent: 0,
          filter: 'blur(0px)',
          duration: 2.1,
          ease: 'expo.out',
          stagger: (_i: number, target: Element) => Number((target as HTMLElement).dataset.letter) * 0.13,
        },
      ).fromTo(rest, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 1.3, ease: 'expo.out', stagger: 0.08 }, 0.9)
    }, el)
    return () => ctx.revert()
  }, [loaded, word])

  // scroll: word drifts up and dissolves, ring box stays
  useEffect(() => {
    const el = root.current
    if (!el || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      const layers = el.querySelectorAll('[data-layer]')
      gsap.to(layers, {
        yPercent: -38,
        letterSpacing: '0.06em',
        ease: 'none',
        scrollTrigger: { trigger: el, start: 'top top', end: 'bottom top', scrub: true },
      })
      gsap.to(el.querySelectorAll('[data-fade]'), {
        opacity: 0,
        y: -40,
        ease: 'none',
        scrollTrigger: { trigger: el, start: 'top top', end: '45% top', scrub: true },
      })
    }, el)
    ScrollTrigger.refresh()
    return () => ctx.revert()
  }, [])

  const renderWord = (front: boolean) =>
    letters.map((ch, i) => (
      <span
        key={i}
        data-letter={i}
        className={s.letter}
        style={front && !FRONT.has(i) ? { visibility: 'hidden' } : undefined}
        aria-hidden="true"
      >
        {ch}
      </span>
    ))

  return (
    <section ref={root} className={s.hero} aria-label={t('home.hero.aria')}>
      <VideoSlot src="/video/hero.mp4" className={s.video} />
      <div className={s.horizon} aria-hidden="true" />

      <div className={s.ring}>
        <HeroRing />
      </div>

      {/* base layer: under the shared canvas, the ring passes in front of these letters */}
      <h1 className={s.title} data-layer aria-label={t('home.hero.aria')}>{renderWord(false)}</h1>
      {/* front layer: only FRONT letters visible, drawn above the canvas */}
      <div className={`${s.title} ${s.front}`} data-layer aria-hidden="true">{renderWord(true)}</div>

      <div className={`${s.top} over`} data-fade>
        <p className={s.note} data-intro>
          <span className="eyebrow">{t('home.hero.note')}</span>
          <span className={s.year}>{t('home.hero.year')}</span>
        </p>
      </div>

      <div className={`${s.bottom} over`} data-fade>
        <p className={`${s.slogan} serif italic`} data-intro>{t('common.slogan')}</p>

        <div className={s.scroll} data-intro>
          <span className="eyebrow">{t('common.scroll')}</span>
          <span className={s.scrollLine} aria-hidden="true" />
        </div>

        <ul className={s.facts} data-intro>
          {(['a', 'b', 'c'] as const).map((k, i) => (
            <li key={k}>
              <span className={s.factNum}>{`0${i + 1}`}</span>
              <span className="eyebrow">{t(`home.hero.facts.${k}`)}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
