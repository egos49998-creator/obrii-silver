// CONTRACT — owner: 3D agent. Barely-visible drifting silver dust behind a section. Fills its parent (absolute inset 0).
import { PerspectiveCamera, View } from '@react-three/drei'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import * as THREE from 'three'
import { hasWebGL, isMobile, prefersReducedMotion } from '../lib/device'
import { cx } from './core/cx'
import { shared } from './core/glints'
import { mulberry32 } from './core/rand'
import s from './three.module.css'

const vertex = /* glsl */ `
  attribute vec4 aRand;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uSpeed;
  varying float vA;
  void main() {
    vec3 p = position;
    float t = uTime * uSpeed;
    p.y = mod(p.y + t * (0.05 + aRand.x * 0.12) + 3.0, 6.0) - 3.0;
    p.x += sin(t * 0.3 + aRand.y * 6.28) * 0.25;
    p.z += cos(t * 0.25 + aRand.z * 6.28) * 0.2;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float edge = smoothstep(3.0, 2.2, abs(p.y));
    vA = (0.18 + 0.5 * aRand.w) * (0.55 + 0.45 * sin(uTime * (0.8 + aRand.x * 2.0) + aRand.y * 40.0)) * edge;
    gl_PointSize = (1.0 + aRand.w * 2.2) * uPixelRatio * (6.0 / -mv.z);
  }
`
const fragment = /* glsl */ `
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d) * vA;
    gl_FragColor = vec4(vec3(0.86, 0.89, 0.96) * a, a);
  }
`

function Dust({ density }: { density: number }) {
  const { geo, mat } = useMemo(() => {
    const n = Math.round(Math.min(1200, 320 * density * (isMobile() ? 0.5 : 1)))
    const rnd = mulberry32(3)
    const pos = new Float32Array(n * 3)
    const rand = new Float32Array(n * 4)
    for (let i = 0; i < n; i++) {
      pos.set([(rnd() - 0.5) * 9, (rnd() - 0.5) * 6, (rnd() - 0.5) * 4], i * 3)
      rand.set([rnd(), rnd(), rnd(), rnd() * rnd()], i * 4)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aRand', new THREE.BufferAttribute(rand, 4))
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: shared.uTime, uPixelRatio: shared.uPixelRatio, uSpeed: { value: prefersReducedMotion() ? 0 : 1 } },
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
    return { geo, mat }
  }, [density])
  useEffect(() => () => (geo.dispose(), mat.dispose()), [geo, mat])
  return (
    <>
      <PerspectiveCamera makeDefault fov={50} position={[0, 0, 6]} />
      <points geometry={geo} material={mat} frustumCulled={false} />
    </>
  )
}

export function DustField({ className, density = 1 }: { className?: string; density?: number }) {
  const ref = useRef<HTMLElement>(null)
  if (!hasWebGL()) return <div className={cx(s.fill, className)} style={{ pointerEvents: 'none' }} />
  return (
    <View ref={ref as RefObject<HTMLElement>} className={cx(s.fill, className)} style={{ pointerEvents: 'none' }} index={1} aria-hidden>
      <Dust density={density} />
    </View>
  )
}
