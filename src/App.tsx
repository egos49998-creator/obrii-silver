import { lazy, Suspense, useCallback, useEffect } from 'react'
import { BrowserRouter, HashRouter, Route, Routes, useLocation } from 'react-router'
import { useHtmlLang, useT } from './i18n'
import { useApp } from './lib/appStore'
import { SharedCanvas } from './three/SharedCanvas'
import { SmoothScroll } from './motion/SmoothScroll'
import { Preloader } from './motion/Preloader'
import { PageTransition } from './motion/PageTransition'
import { Cursor } from './motion/Cursor'
import { Grain } from './motion/Grain'
import { Header } from './components/Header'
import { Footer } from './components/Footer'
import { CartDrawer } from './shop/CartDrawer'
import Home from './pages/Home'
import { getProduct } from './data/products'

const Catalog = lazy(() => import('./pages/Catalog'))
const Product = lazy(() => import('./pages/Product'))
const Checkout = lazy(() => import('./pages/Checkout'))
const Thanks = lazy(() => import('./pages/Thanks'))
const NotFound = lazy(() => import('./pages/NotFound'))

/** Per-route, per-language document title (tabs, history, shares). */
function useDocumentTitle() {
  const { t, pick, lang } = useT()
  const { pathname } = useLocation()
  useEffect(() => {
    const brand = t('common.brand')
    const seg = pathname.split('/').filter(Boolean)
    let page = ''
    if (seg[0] === 'catalog') page = t('common.nav.catalog')
    else if (seg[0] === 'product') { const p = getProduct(seg[1] ?? ''); page = p ? pick(p.name) : t('shop.product.notFoundEyebrow') }
    else if (seg[0] === 'checkout') page = t('shop.checkout.eyebrow')
    else if (seg[0] === 'thanks') page = t('shop.thanks.eyebrow')
    else if (seg.length) page = t('home.notFound.eyebrow')
    document.title = page ? `${page} — ${brand}` : `${brand} — ${t('common.slogan').toLowerCase()}`
  }, [pathname, lang, t, pick])
}

function Shell() {
  useHtmlLang()
  useDocumentTitle()
  const { t } = useT()
  const loaded = useApp((s) => s.loaded)
  const setLoaded = useApp((s) => s.setLoaded)
  const onPreloaded = useCallback(() => setLoaded(true), [setLoaded])

  return (
    <SmoothScroll>
      <a className="skip-link" href="#main">{t('common.skip')}</a>
      <SharedCanvas />
      <Header />
      <main id="main" tabIndex={-1}>
        <Suspense fallback={<div style={{ minHeight: '100vh' }} />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/catalog" element={<Catalog />} />
            <Route path="/product/:id" element={<Product />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/thanks/:orderId" element={<Thanks />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
      <CartDrawer />
      <PageTransition />
      <Cursor />
      <Grain />
      {!loaded && <Preloader onComplete={onPreloaded} />}
    </SmoothScroll>
  )
}

// Static demo build (no server rewrites, e.g. an embedded preview) routes on the hash.
const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter

export default function App() {
  return (
    <Router>
      <Shell />
    </Router>
  )
}
