// CONTRACT — owner: content agent. Fixed header: logo, nav, LangSwitch, SoundToggle, CartButton.
import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { useLocation } from 'react-router'
import { useT, type Lang } from '../i18n'
import { TransitionLink } from '../motion/PageTransition'
import { RollText } from '../motion/primitives'
import { SoundToggle } from '../motion/SoundToggle'
import { getLenis } from '../motion/SmoothScroll'
import { CartButton } from '../shop/CartButton'
import { RingMark } from './RingMark'
import { scrollToId } from './scrollTo'
import s from './Header.module.css'

type NavItem = { key: 'catalog' | 'craft' | 'lookbook' | 'contacts'; to: string; hash?: string; homeOnly?: boolean }
const NAV: NavItem[] = [
  { key: 'catalog', to: '/catalog' },
  { key: 'craft', to: '/#craft', hash: 'craft', homeOnly: true },
  { key: 'lookbook', to: '/#lookbook', hash: 'lookbook', homeOnly: true },
  { key: 'contacts', to: '#contacts', hash: 'contacts' },
]

function LangSwitch({ className }: { className?: string }) {
  const { t, lang, setLang } = useT()
  const langs: Lang[] = ['ua', 'en']
  return (
    <div className={`${s.lang} ${className ?? ''}`} role="group" aria-label={t('common.lang.label')} data-lang={lang}>
      <span className={s.langIndicator} aria-hidden="true" />
      {langs.map((l) => (
        <button
          key={l}
          type="button"
          className={s.langBtn}
          aria-pressed={lang === l}
          lang={l === 'ua' ? 'uk' : 'en'}
          onClick={() => setLang(l)}
        >
          {t(`common.lang.${l}`)}
        </button>
      ))}
    </div>
  )
}

export function Header() {
  const { t } = useT()
  const { pathname } = useLocation()
  const isHome = pathname === '/'
  const [hidden, setHidden] = useState(false)
  const [solid, setSolid] = useState(false)
  const [open, setOpen] = useState(false)
  const burgerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  // hide on scroll down, show on scroll up; night backdrop after the hero
  useEffect(() => {
    let last = window.scrollY
    let raf = 0
    const update = () => {
      raf = 0
      const y = window.scrollY
      const d = y - last
      if (Math.abs(d) > 4) {
        setHidden(d > 0 && y > 140)
        last = y
      }
      setSolid(y > (isHome ? window.innerHeight * 0.82 : 40))
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf) }
  }, [isHome])

  // close the menu on route change
  useEffect(() => { setOpen(false) }, [pathname])

  // menu: lock scroll, Esc to close, focus management
  useEffect(() => {
    if (!open) return
    const lenis = getLenis()
    lenis?.stop()
    document.documentElement.style.overflow = 'hidden'
    const first = menuRef.current?.querySelector<HTMLElement>('a, button')
    window.setTimeout(() => first?.focus(), 60)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); burgerRef.current?.focus() }
      if (e.key === 'Tab' && menuRef.current) {
        const f = Array.from(menuRef.current.querySelectorAll<HTMLElement>('a, button')).concat(burgerRef.current ?? [])
        const i = f.indexOf(document.activeElement as HTMLElement)
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1]?.focus() }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0]?.focus() }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.documentElement.style.overflow = ''
      lenis?.start()
    }
  }, [open])

  const onHash = useCallback((e: MouseEvent, hash: string) => {
    e.preventDefault()
    setOpen(false)
    // wait one frame so Lenis is running again after the menu closes
    requestAnimationFrame(() => scrollToId(hash))
  }, [])

  const renderLink = (item: NavItem, variant: 'bar' | 'menu', i: number) => {
    const label = t(`common.nav.${item.key}`)
    const content = variant === 'bar' ? <RollText>{label}</RollText> : <span className={s.menuLinkText}>{label}</span>
    const cls = variant === 'bar' ? s.navLink : s.menuLink
    const style = variant === 'menu' ? ({ '--i': i } as CSSProperties) : undefined
    const current = item.key === 'catalog' && pathname.startsWith('/catalog') ? 'page' : undefined
    const num = variant === 'menu' ? <span className={s.menuNum} aria-hidden="true">{String(i + 1).padStart(2, '0')}</span> : null
    if (item.hash && (!item.homeOnly || isHome)) {
      return (
        <a href={`#${item.hash}`} className={cls} style={style} onClick={(e) => onHash(e, item.hash!)}>
          {num}{content}
        </a>
      )
    }
    return (
      <TransitionLink to={item.to} className={cls} style={style} aria-current={current} onClick={() => setOpen(false)}>
        {num}{content}
      </TransitionLink>
    )
  }

  return (
    <header
      className={s.header}
      data-hidden={hidden && !open ? '' : undefined}
      data-solid={solid ? '' : undefined}
      data-open={open ? '' : undefined}
    >
      <div className={s.bar}>
        <TransitionLink to="/" className={s.logo} aria-label={`${t('common.brand')} — ${t('common.nav.home')}`} aria-current={isHome ? 'page' : undefined}>
          <RingMark className={s.mark} />
          <span className={s.word}>{t('common.brand')}</span>
        </TransitionLink>

        <nav className={s.nav} aria-label={t('common.nav.menu')}>
          <ul>
            {NAV.map((item, i) => <li key={item.key}>{renderLink(item, 'bar', i)}</li>)}
          </ul>
        </nav>

        <div className={s.tools}>
          <LangSwitch className={s.hideMobile} />
          <SoundToggle className={`${s.sound} ${s.hideMobile}`} />
          <CartButton className={s.cart} />
          <button
            ref={burgerRef}
            type="button"
            className={s.burger}
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? t('common.nav.close') : t('common.nav.menu')}
            onClick={() => setOpen((v) => !v)}
          >
            <span /><span />
          </button>
        </div>
      </div>

      <div
        id="site-menu"
        ref={menuRef}
        className={s.menu}
        role="dialog"
        aria-modal="true"
        aria-label={t('common.nav.menu')}
        aria-hidden={!open}
        inert={!open}
      >
        <div className={s.menuGlow} aria-hidden="true" />
        <nav aria-label={t('common.nav.menu')}>
          <ul className={s.menuList}>
            {NAV.map((item, i) => <li key={item.key}>{renderLink(item, 'menu', i)}</li>)}
          </ul>
        </nav>
        <div className={s.menuFoot} style={{ '--i': NAV.length } as CSSProperties}>
          <LangSwitch />
          <SoundToggle className={s.sound} />
          <p className={`${s.menuSlogan} serif italic`}>{t('common.slogan')}</p>
        </div>
      </div>
    </header>
  )
}
