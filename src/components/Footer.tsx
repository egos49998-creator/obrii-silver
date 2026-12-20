// CONTRACT — owner: content agent. Giant OBRII word reflecting cursor light, newsletter, contacts, socials.
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { useT } from '../i18n'
import { prefersReducedMotion } from '../lib/device'
import { RollText } from '../motion/primitives'
import { RingMark } from './RingMark'
import { scrollToTop } from './scrollTo'
import s from './Footer.module.css'

const NEWS_KEY = 'obrii-newsletter'
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function Newsletter() {
  const { t } = useT()
  const [email, setEmail] = useState('')
  const [error, setError] = useState(false)
  const [done, setDone] = useState<string | null>(() => {
    try { return (JSON.parse(localStorage.getItem(NEWS_KEY) ?? 'null') as { email?: string } | null)?.email ?? null } catch { return null }
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const v = email.trim()
    if (!EMAIL_RE.test(v)) { setError(true); return }
    try { localStorage.setItem(NEWS_KEY, JSON.stringify({ email: v, at: new Date().toISOString() })) } catch { /* private mode */ }
    setError(false)
    setDone(v)
  }

  return (
    <div className={s.news}>
      <p className="eyebrow">{t('home.footer.eyebrow')}</p>
      <h2 className={s.newsTitle}>{t('home.footer.title')}</h2>
      <p className={s.newsText}>{t('home.footer.text')}</p>
      {done ? (
        <div className={s.success} role="status">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1" />
            <path d="M7.5 12.5l3 3 6-7" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div>
            <p>{t('home.footer.success')}</p>
            <button type="button" className={s.again} onClick={() => { setDone(null); setEmail(done) }}>{t('home.footer.again')}</button>
          </div>
        </div>
      ) : (
        <form className={s.form} onSubmit={submit} noValidate data-error={error || undefined}>
          <label htmlFor="newsletter-email" className="sr-only">{t('home.footer.placeholder')}</label>
          <input
            id="newsletter-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder={t('home.footer.placeholder')}
            value={email}
            onChange={(e) => { setEmail(e.target.value); if (error) setError(false) }}
            aria-invalid={error || undefined}
            aria-describedby={error ? 'newsletter-error' : undefined}
          />
          <button type="submit" className={s.submit} aria-label={t('home.footer.submit')}>
            <span className={s.submitText}>{t('home.footer.submit')}</span>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
              <path d="M4 12h15M14 7l5 5-5 5" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <span className={s.formLine} aria-hidden="true" />
          <p id="newsletter-error" className={s.error} aria-live="polite">{error ? t('home.footer.invalid') : ''}</p>
        </form>
      )}
    </div>
  )
}

/** The big word: metal gradient + a moon highlight that follows the cursor (smoothed), idles in a slow orbit. */
function MetalWord({ text }: { text: string }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const wordRef = useRef<HTMLSpanElement>(null)

  // fit the word to the full width
  useLayoutEffect(() => {
    const wrap = wrapRef.current
    const word = wordRef.current
    if (!wrap || !word) return
    const fit = () => {
      word.style.fontSize = '100px'
      const w = word.getBoundingClientRect().width
      if (w > 0) word.style.fontSize = `${(wrap.clientWidth / w) * 100 * 0.995}px`
    }
    fit()
    document.fonts?.ready.then(fit)
    const ro = new ResizeObserver(fit)
    ro.observe(wrap)
    return () => ro.disconnect()
  }, [text])

  useEffect(() => {
    const word = wordRef.current
    if (!word) return
    const reduced = prefersReducedMotion()
    let tx = 0.3, ty = 0.4, x = 0.3, y = 0.4
    let hasPointer = false
    let lastMove = 0
    let raf = 0
    let visible = false
    const t0 = performance.now()
    const onMove = (e: PointerEvent) => {
      const r = word.getBoundingClientRect()
      tx = (e.clientX - r.left) / r.width
      ty = (e.clientY - r.top) / r.height
      hasPointer = true
      lastMove = performance.now()
    }
    const loop = (now: number) => {
      raf = 0
      if (!visible) return
      // idle orbit when no pointer for a while (touch screens, or a resting mouse)
      if (!hasPointer || now - lastMove > 2600) {
        const k = (now - t0) / 1000
        tx = 0.5 + Math.sin(k * 0.35) * 0.42
        ty = 0.45 + Math.sin(k * 0.6) * 0.3
      }
      x += (tx - x) * 0.08
      y += (ty - y) * 0.08
      word.style.setProperty('--mx', `${(x * 100).toFixed(2)}%`)
      word.style.setProperty('--my', `${(y * 100).toFixed(2)}%`)
      raf = requestAnimationFrame(loop)
    }
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible && !raf && !reduced) raf = requestAnimationFrame(loop)
    })
    io.observe(word)
    if (!reduced) window.addEventListener('pointermove', onMove, { passive: true })
    return () => { io.disconnect(); window.removeEventListener('pointermove', onMove); cancelAnimationFrame(raf) }
  }, [])

  return (
    <div ref={wrapRef} className={s.wordWrap} aria-hidden="true">
      <span ref={wordRef} className={s.word} data-text={text}>{text}</span>
    </div>
  )
}

export function Footer() {
  const { t } = useT()
  const social = ['Instagram', 'Pinterest', 'Telegram']
  return (
    <footer id="contacts" className={s.footer}>
      <div className={s.glow} aria-hidden="true" />
      <div className={s.grid}>
        <Newsletter />

        <address className={s.contacts}>
          <p className="eyebrow">{t('home.footer.workshop')}</p>
          <p className={s.addr}>{t('home.footer.address')}</p>
          <p className={s.hours}>{t('home.footer.hours')}</p>
          <a className={s.contactLink} href="mailto:atelier@obrii.example"><RollText>atelier@obrii.example</RollText></a>
          <a className={s.contactLink} href="tel:+380441234567"><RollText>+380 44 123 45 67</RollText></a>
        </address>

        <nav className={s.social} aria-label={t('home.footer.socials')}>
          <p className="eyebrow">{t('home.footer.socials')}</p>
          <ul>
            {social.map((n, i) => (
              <li key={n}>
                <a href="#" className={s.socialLink} onClick={(e) => e.preventDefault()}>
                  <span className={s.socialNum}>{String(i + 1).padStart(2, '0')}</span>
                  <RollText>{n}</RollText>
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true">
                    <path d="M7 17L17 7M9 7h8v8" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
                  </svg>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <p className={`${s.slogan} serif italic`}>{t('common.slogan')}</p>
      </div>

      <MetalWord text={t('common.brandLatin')} />

      <div className={s.bottom}>
        <p className={s.rights}><RingMark size={14} /> {t('home.footer.rights')}</p>
        <ul className={s.legal}>
          {(['privacy', 'terms', 'shipping'] as const).map((k) => (
            <li key={k}><a href="#" onClick={(e) => e.preventDefault()}>{t(`home.footer.legal.${k}`)}</a></li>
          ))}
        </ul>
        <p className={s.demo}>{t('home.footer.demo')}</p>
        <button type="button" className={s.top} onClick={scrollToTop}>
          <RollText>{t('home.footer.top')}</RollText>
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true">
            <path d="M12 19V5M6 11l6-6 6 6" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </footer>
  )
}
