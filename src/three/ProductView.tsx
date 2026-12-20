// CONTRACT — owner: 3D agent.
// A DOM box (fills its parent unless className sizes it) that shows the product's procedural 3D model
// through a drei <View>. Used in: home Collection, catalog cards, "you may also like".
import { View } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type CSSProperties, type RefObject } from 'react'
import type * as THREE from 'three'
import type { Product } from '../data/products'
import { useT } from '../i18n'
import { hasWebGL, prefersReducedMotion } from '../lib/device'
import { Silhouette } from '../shop/Silhouette'
import { Fallback } from './core/Fallback'
import { Stage } from './core/Stage'
import { cx } from './core/cx'
import { fitDistance, getModel } from './core/models'
import { useGliders } from './core/useGliders'
import s from './three.module.css'

export interface ProductViewProps {
  product: Product
  /** 'hover' — idle slow spin, on hover of the closest [data-product-hover] ancestor (or self) it zooms in & turns. */
  interaction?: 'hover' | 'none'
  className?: string
  style?: CSSProperties
}

const FOV = 28

function ProductScene({ product, hover, interaction }: { product: Product; hover: RefObject<boolean>; interaction: 'hover' | 'none' }) {
  const tpl = getModel(product)
  const obj = useMemo(() => tpl.object.clone(true), [tpl])
  const spin = useRef<THREE.Group>(null)
  const cam = useRef<THREE.PerspectiveCamera>(null)
  const st = useRef({ h: 0, turn: 0, angle: (product.model.seed % 7) * 0.6, reduced: prefersReducedMotion() })
  const animateGliders = useGliders(obj)
  const sway = product.model.kind === 'pendant' || product.model.kind === 'earring'

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const g = spin.current
    const c = cam.current
    if (!g || !c) return
    const v = st.current
    const target = interaction === 'hover' && hover.current ? 1 : 0
    v.h += (target - v.h) * (1 - Math.exp(-dt * 4.5))
    if (!v.reduced) v.angle += dt * (0.22 + v.h * 0.25)
    v.turn += (v.h * 0.9 - v.turn) * (1 - Math.exp(-dt * 3))
    // pendants & earrings have a back side: they sway instead of turning a full circle
    g.rotation.y = (sway ? Math.sin(v.angle * 1.4) * 0.55 : v.angle) + v.turn
    g.rotation.x = v.h * 0.12
    const d = fitDistance(tpl.fit, FOV, c.aspect || 1) * (1 - 0.16 * v.h)
    c.position.set(0, d * 0.04, d)
    c.lookAt(0, 0, 0)
    animateGliders(state.clock.elapsedTime, v.reduced)
  })

  return (
    <Stage fov={FOV} position={[0, 0, 6]} cameraRef={cam}>
      <group ref={spin}>
        <primitive object={obj} />
      </group>
    </Stage>
  )
}

export function ProductView({ product, interaction = 'hover', className, style }: ProductViewProps) {
  const { pick } = useT()
  const ref = useRef<HTMLElement>(null)
  const hover = useRef(false)
  const webgl = hasWebGL()

  useEffect(() => {
    const el = ref.current
    if (!el || interaction !== 'hover') return
    const target = (el.closest('[data-product-hover]') as HTMLElement | null) ?? el
    const on = () => (hover.current = true)
    const off = () => (hover.current = false)
    target.addEventListener('pointerenter', on)
    target.addEventListener('pointerleave', off)
    target.addEventListener('focusin', on)
    target.addEventListener('focusout', off)
    return () => {
      target.removeEventListener('pointerenter', on)
      target.removeEventListener('pointerleave', off)
      target.removeEventListener('focusin', on)
      target.removeEventListener('focusout', off)
    }
  }, [interaction, webgl])

  if (!webgl) return <Fallback className={className} style={style} label={pick(product.name)}><Silhouette product={product} /></Fallback>

  return (
    <View
      ref={ref as RefObject<HTMLElement>}
      className={cx(s.box, className)}
      index={2}
      style={style}
      aria-label={pick(product.name)}
    >
      <ProductScene product={product} hover={hover} interaction={interaction} />
    </View>
  )
}
