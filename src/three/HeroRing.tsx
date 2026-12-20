// CONTRACT — owner: 3D agent. Hero ring made of particles that merge into liquid silver and freeze.
// Fills its parent. Waits for useApp().loaded before the intro. Mouse tilt + cursor light; gyroscope on mobile
// (renders its own small "enable tilt" button on iOS when permission is required).
import { View } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import * as THREE from 'three'
import { useT } from '../i18n'
import { useApp } from '../lib/appStore'
import { hasWebGL, isMobile, prefersReducedMotion } from '../lib/device'
import { Fallback } from './core/Fallback'
import { Stage } from './core/Stage'
import { cx } from './core/cx'
import { MOON } from './core/env'
import { createGlints } from './core/glints'
import { makeLiquid } from './core/liquid'
import { getRingParts } from './core/models'
import { createParticles } from './core/particles'
import { mulberry32 } from './core/rand'
import { getHaloTexture } from './core/textures'
import s from './three.module.css'

// ————————————————————————— shared pointer / gyro input (normalised −1..1)

const input = { x: 0, y: 0, gyro: false }
let inputUsers = 0
function onPointer(e: PointerEvent) {
  if (input.gyro) return
  input.x = (e.clientX / window.innerWidth) * 2 - 1
  input.y = -((e.clientY / window.innerHeight) * 2 - 1)
}
function onOrient(e: DeviceOrientationEvent) {
  if (e.gamma == null || e.beta == null) return
  input.gyro = true
  input.x = THREE.MathUtils.clamp(e.gamma / 28, -1, 1)
  input.y = THREE.MathUtils.clamp(-(e.beta - 45) / 28, -1, 1)
}
function useInput() {
  useEffect(() => {
    if (inputUsers++ === 0) window.addEventListener('pointermove', onPointer, { passive: true })
    return () => {
      if (--inputUsers === 0) {
        window.removeEventListener('pointermove', onPointer)
        window.removeEventListener('deviceorientation', onOrient)
      }
    }
  }, [])
}

type DOEWithPermission = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> }

function useGyro() {
  const [needsButton, setNeedsButton] = useState(false)
  useEffect(() => {
    if (!isMobile() || typeof DeviceOrientationEvent === 'undefined') return
    const DOE = DeviceOrientationEvent as DOEWithPermission
    if (typeof DOE.requestPermission === 'function') setNeedsButton(true)
    else window.addEventListener('deviceorientation', onOrient)
  }, [])
  const request = async () => {
    const DOE = DeviceOrientationEvent as DOEWithPermission
    try {
      const res = await DOE.requestPermission?.()
      if (res === 'granted') window.addEventListener('deviceorientation', onOrient)
    } catch {
      /* user dismissed */
    }
    setNeedsButton(false)
  }
  return { needsButton, request }
}

// ————————————————————————— scene

const HERO = { profile: 'knife' as const, engraving: 'horizon' as const, width: 1.35, seed: 11 }
const FOV = 26

function fitRing(c: THREE.PerspectiveCamera, fill: number) {
  // ring outer radius ≈ 1.2; keep it inside `fill` of the smaller viewport side
  const tv = Math.tan(THREE.MathUtils.degToRad(FOV) / 2)
  const aspect = c.aspect || 1
  const needV = 1.25 / (tv * fill)
  const needH = 1.25 / (tv * aspect * fill)
  return Math.max(needV, needH)
}

function RingParticlesScene({ mode }: { mode: 'hero' | 'thanks' }) {
  const parts = getRingParts(HERO.profile, HERO.engraving, HERO.width, HERO.seed)
  const reduced = useMemo(() => prefersReducedMotion(), [])
  const mobile = useMemo(() => isMobile(), [])
  const scene = useThree((st) => st.scene)

  const liquid = useMemo(() => makeLiquid(parts.material), [parts])
  const swarm = useMemo(
    () => createParticles(parts.geometry, mode === 'hero' ? (mobile ? 3500 : 9000) : mobile ? 2600 : 6000, mode === 'hero' ? 7 : 19, mode === 'hero' ? 34 : 46),
    [parts, mode, mobile],
  )
  const glints = useMemo(() => {
    const g = new THREE.Group()
    g.add(new THREE.Mesh(parts.geometry))
    g.updateMatrixWorld(true)
    return createGlints(g, 70, mulberry32(5))
  }, [parts])
  const haloMat = useMemo(
    () => new THREE.SpriteMaterial({ map: getHaloTexture(), color: MOON, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    [],
  )
  useEffect(
    () => () => {
      liquid.material.dispose()
      swarm.dispose()
      glints.geometry.dispose()
      haloMat.dispose()
    },
    [liquid, swarm, glints, haloMat],
  )

  const tilt = useRef<THREE.Group>(null)
  const spin = useRef<THREE.Group>(null)
  const solid = useRef<THREE.Mesh>(null)
  const cam = useRef<THREE.PerspectiveCamera>(null)
  const light = useRef<THREE.PointLight>(null)
  const st = useRef({ t0: -1, mx: 0, my: 0, spin: 0 })

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const v = st.current
    const now = state.clock.elapsedTime
    const ready = mode === 'thanks' || useApp.getState().loaded
    if (ready && v.t0 < 0) v.t0 = now
    const T = reduced ? 99 : v.t0 < 0 ? 0 : now - v.t0

    // timeline
    const um = swarm.material.uniforms
    let solidO = 1
    if (mode === 'hero') {
      um.uProgress.value = Math.min(1, T / 2.7)
      um.uOpacity.value = v.t0 < 0 ? 0.25 : 1 - THREE.MathUtils.smoothstep(T, 2.5, 4.4)
      solidO = THREE.MathUtils.smoothstep(T, 2.2, 3.4)
      liquid.uniforms.uAmp.value = reduced ? 0 : 0.036 * THREE.MathUtils.smoothstep(T, 1.9, 2.6) * (1 - THREE.MathUtils.smoothstep(T, 2.9, 5.4))
      swarm.points.visible = !reduced && T < 4.5
    } else {
      um.uProgress.value = reduced ? 1 : Math.min(1, T / 3.2)
      um.uOpacity.value = Math.min(1, 0.3 + T)
      um.uBreath.value = THREE.MathUtils.smoothstep(T, 2.6, 4.5)
      solidO = 0
    }
    liquid.material.opacity = solidO
    if (solid.current) solid.current.visible = solidO > 0.002
    glints.visible = solidO > 0.98
    haloMat.opacity = (mode === 'hero' ? 0.1 + 0.08 * solidO : 0.12) * (0.85 + 0.15 * Math.sin(now * 0.6))

    // motion: slow spin + tilt toward pointer / device
    const k = 1 - Math.exp(-dt * 2.6)
    v.mx += (input.x - v.mx) * k
    v.my += (input.y - v.my) * k
    const introTurn = mode === 'hero' && !reduced ? (1 - THREE.MathUtils.smoothstep(T, 0, 4.2)) * 1.4 : 0
    if (!reduced) v.spin += dt * (mode === 'hero' ? 0.16 : 0.12)
    if (spin.current) spin.current.rotation.y = v.spin + introTurn
    if (tilt.current) {
      tilt.current.rotation.x = Math.PI / 2 - 0.42 - v.my * 0.32
      tilt.current.rotation.z = 0.18 - v.mx * 0.4
    }
    // highlight follows the cursor: point light + environment rotation
    if (light.current) light.current.position.set(v.mx * 4, v.my * 3 + 0.6, 3.2)
    scene.environmentRotation.set(-v.my * 0.35, v.mx * 0.7 + (reduced ? Math.sin(now * 0.15) * 0.3 : 0), 0)

    const c = cam.current
    if (c) {
      const d = fitRing(c, mode === 'hero' ? 0.74 : 0.62)
      c.position.set(0, 0, d)
      c.lookAt(0, 0, 0)
    }
  })

  return (
    <Stage fov={FOV} position={[0, 0, 9]} cameraRef={cam}>
      <pointLight ref={light} color="#eef3ff" intensity={22} distance={14} />
      <sprite material={haloMat} position={[0, 0, -2]} scale={[7.5, 7.5, 1]} />
      <group ref={tilt}>
        <group ref={spin}>
          {mode === 'hero' && <mesh ref={solid} geometry={parts.geometry} material={liquid.material} />}
          <primitive object={swarm.points} />
          {mode === 'hero' && <primitive object={glints} />}
        </group>
      </group>
    </Stage>
  )
}

function RingCanvasBox({ className, mode }: { className?: string; mode: 'hero' | 'thanks' }) {
  const { t } = useT()
  useInput()
  const { needsButton, request } = useGyro()
  const ref = useRef<HTMLElement>(null)
  if (!hasWebGL()) return <Fallback className={className} />
  return (
    <div className={cx(s.wrap, className)}>
      <View ref={ref as RefObject<HTMLElement>} className={s.fill} index={2} aria-hidden>
        <RingParticlesScene mode={mode} />
      </View>
      {mode === 'hero' && needsButton && (
        <button type="button" className={s.gyro} onClick={request}>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.1" aria-hidden>
            <rect x="4" y="1.5" width="6" height="11" rx="1.2" />
            <path d="M1.5 5.5c-.7 1-.7 2 0 3M12.5 5.5c.7 1 .7 2 0 3" />
          </svg>
          {t('common.gyroEnable')}
        </button>
      )}
    </div>
  )
}

export function HeroRing({ className }: { className?: string }) {
  return <RingCanvasBox className={className} mode="hero" />
}

/** Particle ring for the thank-you page (gathers into a ring, gently breathes). Fills its parent. */
export function ThanksRing({ className }: { className?: string }) {
  return <RingCanvasBox className={className} mode="thanks" />
}
