// owner: content agent. Poetic 404.
import { useT } from '../i18n'
import { TransitionLink } from '../motion/PageTransition'
import { Magnetic, RollText, SplitReveal } from '../motion/primitives'
import { DustField } from '../three/DustField'
import s from './NotFound.module.css'

export default function NotFound() {
  const { t } = useT()
  return (
    <section className={s.page} aria-labelledby="nf-title">
      <DustField className={s.dust} density={0.8} />
      <div className={s.moon} aria-hidden="true" />
      <p className={s.code} aria-hidden="true">{t('home.notFound.code')}</p>
      <div className={`${s.copy} over`}>
        <p className="eyebrow">{t('home.notFound.eyebrow')}</p>
        <SplitReveal as="h1" type="words" trigger="mount" className={s.title}>{t('common.notFound.title')}</SplitReveal>
        <p className={`${s.text} serif italic`}>{t('common.notFound.text')}</p>
        <Magnetic strength={0.3}>
          <TransitionLink to="/" className={s.back}>
            <svg viewBox="0 0 48 12" width="40" height="12" fill="none" aria-hidden="true"><path d="M48 6H2M7 1L2 6l5 5" stroke="currentColor" strokeWidth="1" /></svg>
            <RollText>{t('common.notFound.back')}</RollText>
          </TransitionLink>
        </Magnetic>
      </div>
    </section>
  )
}
