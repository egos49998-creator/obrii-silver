// owner: content agent. Editorial asymmetric grid of client photos (placeholders until files land in /public/images/lookbook).
import type { CSSProperties } from 'react'
import { useT } from '../../i18n'
import { ImageSlot } from '../../components/ImageSlot'
import { getProduct } from '../../data/products'
import { Silhouette } from '../../shop/Silhouette'
import { Magnetic, Parallax, Reveal, RollText, SplitReveal } from '../../motion/primitives'
import s from './Lookbook.module.css'

/** `piece`: the product in the shot — its line drawing stands in until the photo exists */
const SHOTS = [
  { n: 1, cls: 'a', speed: 0.06, dir: 'up', piece: 'obrii' },
  { n: 2, cls: 'b', speed: 0.18, dir: 'left', piece: 'misiats' },
  { n: 3, cls: 'c', speed: -0.06, dir: 'up', piece: 'orbita' },
  { n: 4, cls: 'd', speed: 0.24, dir: 'down', piece: 'pivnich' },
  { n: 5, cls: 'e', speed: 0.1, dir: 'right', piece: 'pryplyv' },
  { n: 6, cls: 'f', speed: -0.1, dir: 'center', piece: '' },
] as const

export function Lookbook() {
  const { t } = useT()
  return (
    <section id="lookbook" className={s.lookbook} aria-labelledby="lookbook-title">
      <header className={s.head}>
        <p className="eyebrow"><span className={s.idx}>(05)</span> {t('home.lookbook.eyebrow')}</p>
        <h2 id="lookbook-title" className={s.title}>
          <SplitReveal as="span" type="chars" className={s.t1}>{t('home.lookbook.title1')}</SplitReveal>
          <SplitReveal as="span" type="chars" delay={0.15} className={s.t2}>{t('home.lookbook.title2')}</SplitReveal>
        </h2>
        <p className={s.lead}>{t('home.lookbook.lead')}</p>
      </header>

      <div className={s.grid}>
        {SHOTS.map((shot) => {
          const piece = shot.piece ? getProduct(shot.piece) : undefined
          return (
          <figure key={shot.n} className={`${s.shot} ${s[shot.cls]}`}>
            <Parallax speed={shot.speed} className={s.par}>
              <Reveal direction={shot.dir} className={s.reveal}>
                <ImageSlot
                  src={`/images/lookbook/${shot.n}.jpg`}
                  alt={t(`home.lookbook.captions.${shot.n}`)}
                  label={`${t('common.nav.lookbook')} · 0${shot.n}`}
                  art={piece ? <Silhouette product={piece} /> : undefined}
                  className={s.img}
                  style={{ '--glint-delay': `${shot.n * 0.9}s` } as CSSProperties}
                />
              </Reveal>
              <figcaption className={s.caption}>
                <span className={s.capNum}>0{shot.n}</span>
                <span>{t(`home.lookbook.captions.${shot.n}`)}</span>
              </figcaption>
            </Parallax>
          </figure>
          )
        })}
      </div>

      <div className={s.cta}>
        <p className={`${s.ctaText} serif italic`}>{t('home.lookbook.cta')}</p>
        <Magnetic strength={0.3}>
          <a href="#" className={s.handle} onClick={(e) => e.preventDefault()} data-cursor={t('common.cursor.open')}>
            <RollText>{t('home.lookbook.handle')}</RollText>
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" aria-hidden="true">
              <path d="M6 18L18 6M8.5 6H18v9.5" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
            </svg>
          </a>
        </Magnetic>
      </div>
    </section>
  )
}
