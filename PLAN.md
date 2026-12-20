# ОБРІЙ / OBRII: план и контракт проекта

Демо-магазин авторского серебра. Тихая роскошь, ночь, лунный свет на металле. Планка качества как у работ с Awwwards.

## Стек
Vite 8 + React 19 + TS 7 · three + @react-three/fiber 9 + drei 10 (+ postprocessing) · GSAP 3.15 (все плагины бесплатны: ScrollTrigger, Flip, …) · split-type · lenis · zustand · react-router 8 · шрифты @fontsource (Cormorant Garamond + Manrope, кириллица) · Vercel (SPA + `api/order.ts`).
Всё бесплатное и open-source: ни платных сервисов, ни платных ассетов.

## Этапы
- **0. Фундамент (готово):** токены, глобальные стили, данные (12 товаров), i18n, сторы корзины и приложения, роутинг, App shell, заглушки-контракты, dev-middleware для API, vercel.json.
- **1. Параллельно четыре агента:** 3D · Анимации · Магазин · Контент и вёрстка (зоны ниже).
- **2. Интеграция:** стыки, единый стиль.
- **3. QA:** build, скриншоты Playwright 1440/390, сценарий покупки, консоль, Lighthouse, проверка на анти-нейрослоп.
- **4. README и отчёт.**

## Раскладка слоёв (ВАЖНО)
Один общий `<Canvas>` (`src/three/SharedCanvas.tsx`): `position: fixed; inset: 0; pointer-events: none; z-index: var(--z-canvas)` (5). Все 3D-окна — drei `<View>`, которые отслеживают DOM-боксы.
- Обычный контент страницы лежит **под** канвасом, поэтому фоны секций не перекрывают 3D (канвас прозрачный).
- Чтобы элемент рисовался **над** 3D: `position: relative; z-index: var(--z-over)` или класс `.over`. Так буквы hero проходят за кольцом.
- `<main>` и обёртки страниц/секций **не должны** создавать контекст наложения: никаких `z-index`/`transform`/`filter`/`opacity<1`/`isolation`/`will-change` на предках View, иначе их дети с `.over` не поднимутся выше канваса. Transform на самом боксе View допустим (drei считает rect).
- Header 50 · drawer 80 · transition 900 · preloader 1000 · cursor 1100 · grain 1200.
- События: Canvas использует `eventSource={document.getElementById('root')}`, так что pointer-события по-прежнему доходят до DOM.

## Конвенции
- Стили: **CSS Modules** (`Component.module.css`) рядом с компонентом. Только токены из `src/styles/tokens.css`, без новых хардкод-цветов, кроме оттенков металла в шейдерах.
- Тексты: только через `useT()` → `t('ns.key')`; локализованные данные через `pick(product.name)`. UA по умолчанию, EN полностью.
- Навигация: `TransitionLink` / `useTransitionNavigate` из `src/motion/PageTransition.tsx` (не голый `Link`).
- Подпись курсора: атрибут `data-cursor="…"` (значение через `t('common.cursor.view')` и т.п.). `data-product-hover` на карточке: ProductView внутри реагирует на hover всей карточки.
- Цена: `formatPrice(n, lang)` + класс `.price` (свеча #E8B27A). Свечной акцент только на ценах, «Додати в кошик» и мелких деталях.
- Reduced motion: `useReducedMotion()` / `prefersReducedMotion()` из `src/lib/device.ts`. Мобильный: `useIsMobile()` (≤820px). WebGL: `hasWebGL()`.
- Иконки: только inline SVG (тонкие линии 1–1.25px). **Никаких эмодзи.**
- Запрещено: фиолетово-синие градиенты, неон, глассморфизм ради эффекта, ряды из трёх одинаковых карточек с иконками, банальные фразы, шрифт Inter, одинаковые отступы во всех секциях.

## Общие модули (владелец: координатор, не переписывать)
`src/styles/*`, `src/data/products.ts`, `src/i18n/index.ts`, `src/i18n/types.ts`, `src/i18n/*/common.ts`, `src/lib/*` (`format`, `device`, `appStore`, `cart`), `src/App.tsx`, `src/main.tsx`, `vite.config.ts`, `vercel.json`, `tsconfig*.json`, `package.json`.
Если нужен новый общий ключ в `common.ts` или пакет: добавить можно, но аккуратно и с отметкой в отчёте.

## Зоны агентов (файлы)
| Агент | Владеет |
|---|---|
| **3D** | `src/three/**` |
| **Анимации** | `src/motion/**` |
| **Магазин** | `src/shop/**`, `src/pages/{Catalog,Product,Checkout,Thanks}.tsx` (+ их css), `api/**`, `src/i18n/*/shop.ts` |
| **Контент** | `src/components/**`, `src/sections/**`, `src/pages/{Home,NotFound}.tsx`, `src/i18n/*/home.ts`, `index.html`, `public/` (favicon, og) |

Экспортируемые имена и props в файлах-контрактах (помечены `// CONTRACT`) менять нельзя: от них зависят другие агенты. Реализация на ваше усмотрение, можно добавлять опциональные props.

## Контракты
- 3D: `SharedCanvas`, `ProductView({product, interaction})`, `ProductViewer({product})`, `HeroRing`, `ThanksRing`, `ExplodedRing({progressRef, onPartsProjected})`, `MoltenSilverShader`, `DustField`.
- Анимации: `SmoothScroll` + `getLenis()`, `Preloader({onComplete})`, `PageTransition`, `TransitionLink`, `useTransitionNavigate()(to, {variant:'curtain'|'none'})`, `Cursor`, `Grain`, `SoundToggle`, `primitives.tsx`: `Magnetic`, `SplitReveal`, `RollText`, `Reveal`, `Parallax`, `Marquee`, `HorizontalScroll`, `AnimatedNumber`.
- Магазин: `CartButton` (`id="cart-target"`), `CartDrawer`, страницы, `api/_lib/handleOrder.ts` → `{status, body}`.
- Контент: `Header`, `Footer`, `ImageSlot({src, alt, hideIfMissing})`, `VideoSlot({src, fallback})`.
- Стор: `useCart` (`items`, `add(id,size?,qty?)`, `remove`, `setQty`, `clear`, `open`, `setOpen`, `bump`), `useCartCount`, `useCartTotal`; `useApp` (`loaded`, `sound`, `transitioning`).

## Маршруты
`/` · `/catalog` (`?cat=rings`) · `/product/:id` · `/checkout` · `/thanks/:orderId` · `*`

## Слоты для материалов заказчика
`public/video/hero.mp4`, `public/video/craft.mp4` · `public/images/lookbook/1..6.jpg` · `public/images/products/<id>.jpg`. Если файла нет, работает фолбэк (шейдер или градиентный плейсхолдер).
