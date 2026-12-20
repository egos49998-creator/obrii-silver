// CONTRACT — owner: 3D agent. Large interactive viewer for the product page:
// drag/touch to rotate, wheel/pinch zoom (clamped), angle buttons (front / side / top) rendered by this component.
import { OrbitControls, View } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, useState, type ComponentRef, type RefObject } from 'react'
import * as THREE from 'three'
import type { Product } from '../data/products'
import { useT } from '../i18n'
import { hasWebGL, prefersReducedMotion } from '../lib/device'
import { Silhouette } from '../shop/Silhouette'
import { Fallback } from './core/Fallback'
import { Stage } from './core/Stage'
import { cx } from './core/cx'
import { L3 } from './core/i18n'
import { fitDistance, getModel } from './core/models'
import { useGliders } from './core/useGliders'
import s from './three.module.css'

export interface ProductViewerProps { product: Product; className?: string }

type Angle = 'front' | 'side' | 'top'
const DIRS: Record<Angle, THREE.Vector3> = {
  front: new THREE.Vector3(0, 0.12, 1).normalize(),
  side: new THREE.Vector3(1, 0.12, 0.02).normalize(),
  top: new THREE.Vector3(0, 1, 0.035).normalize(),
}
const FOV = 30

interface Cmd { dir: THREE.Vector3 | null; resetZoom: boolean }

const _a = new THREE.Vector3()
const _q = new THREE.Quaternion()

function ViewerScene({ product, el, cmd }: { product: Product; el: HTMLElement; cmd: RefObject<Cmd> }) {
  const tpl = getModel(product)
  const obj = useMemo(() => tpl.object.clone(true), [tpl])
  const cam = useRef<THREE.PerspectiveCamera>(null)
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const animateGliders = useGliders(obj)
  const base = useRef(0)
  const idle = useRef(0)
  const reduced = useMemo(() => prefersReducedMotion(), [])

  useFrame((state, delta) => {
    const c = cam.current
    const ctl = controls.current
    if (!c || !ctl) return
    const dt = Math.min(delta, 0.05)
    const d = fitDistance(tpl.fit, FOV, c.aspect || 1, 1.05)
    if (!base.current) {
      base.current = d
      c.position.copy(DIRS.front).multiplyScalar(d)
    }
    base.current = d
    ctl.minDistance = d * 0.5
    ctl.maxDistance = d * 1.7
    // smooth camera tween towards a requested angle (spherical slerp + distance ease)
    const k = cmd.current
    if (k.dir) {
      const off = _a.copy(c.position).sub(ctl.target)
      const len = off.length()
      const from = off.clone().normalize()
      _q.setFromUnitVectors(from, k.dir)
      const t = 1 - Math.exp(-dt * 5.5)
      const step = new THREE.Quaternion().slerp(_q, t)
      from.applyQuaternion(step)
      const nl = len + (d - len) * t
      c.position.copy(ctl.target).addScaledVector(from, nl)
      if (from.angleTo(k.dir) < 0.003 && Math.abs(nl - d) < d * 0.005) k.dir = null
    }
    // gentle auto-rotate after a few idle seconds
    idle.current += dt
    ctl.autoRotate = !reduced && !k.dir && idle.current > 4
    animateGliders(state.clock.elapsedTime, reduced)
  })

  return (
    <Stage fov={FOV} position={[0, 0, 6]} cameraRef={cam}>
      <OrbitControls
        ref={controls}
        domElement={el}
        enableDamping
        dampingFactor={0.07}
        enablePan={false}
        rotateSpeed={0.65}
        zoomSpeed={0.6}
        autoRotateSpeed={0.55}
        onStart={() => {
          idle.current = 0
          cmd.current.dir = null
        }}
        onEnd={() => (idle.current = 0)}
      />
      <primitive object={obj} />
    </Stage>
  )
}

export function ProductViewer({ product, className }: ProductViewerProps) {
  const { t, pick } = useT()
  const [el, setEl] = useState<HTMLElement | null>(null)
  const [active, setActive] = useState<Angle>('front')
  const cmd = useRef<Cmd>({ dir: null, resetZoom: false })
  const webgl = hasWebGL()

  if (!webgl) return <Fallback className={cx(s.viewer, className)} label={pick(product.name)}><Silhouette product={product} /></Fallback>

  const go = (a: Angle) => {
    setActive(a)
    cmd.current.dir = DIRS[a].clone()
  }

  return (
    <div className={cx(s.viewer, className)}>
      <View
        ref={setEl as unknown as RefObject<HTMLElement>}
        className={s.viewerBox}
        index={2}
        data-cursor={t('common.cursor.drag')}
        data-lenis-prevent=""
        aria-label={`${pick(product.name)} — ${pick(L3.dragHint)}`}
      >
        {el && <ViewerScene product={product} el={el} cmd={cmd} />}
      </View>
      <div className={s.angles} role="group" aria-label={pick(L3.angle)}>
        {(['front', 'side', 'top'] as Angle[]).map((a) => (
          <button key={a} type="button" className={s.btn} aria-pressed={active === a} onClick={() => go(a)}>
            {pick(L3[a])}
          </button>
        ))}
      </div>
    </div>
  )
}
