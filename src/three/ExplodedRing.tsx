// CONTRACT — owner: 3D agent. Exploded view of a ring driven by an external scroll progress.
// progressRef.current: 0 = assembled → 0.5 = fully exploded → 1 = assembled again.
// Parts (in order, top→bottom when exploded): 0 metal body, 1 engraving layer, 2 polish (light sweep shell), 3 hallmark "925".
// onPartsProjected (optional) gives screen-space (px, relative to the element) anchors of each part every frame so DOM labels can follow.
// Anchor = the right-hand edge of each part (where a label line would naturally attach).
import { View } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import * as THREE from 'three'
import { hasWebGL } from '../lib/device'
import { Fallback } from './core/Fallback'
import { Stage } from './core/Stage'
import { cx } from './core/cx'
import { MOON, KEY_DIR } from './core/env'
import { shared } from './core/glints'
import { getPlainSilver, silverMaterial } from './core/materials'
import { getRingParts } from './core/models'
import { getHallmarkTextures } from './core/textures'
import s from './three.module.css'

export interface ExplodedRingProps {
  progressRef: { current: number }
  className?: string
  onPartsProjected?: (points: { x: number; y: number }[]) => void
}

const FOV = 30
const OFFSETS = [1.75, 0.6, -0.6, -1.75]
const TILT = -1.12

function makeSweepMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, uColor: { value: MOON.clone() }, uLight: { value: KEY_DIR.clone() }, uAlpha: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vec4 mv = viewMatrix * w;
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uColor; uniform float uAlpha;
      varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main() {
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.5);
        float band = vW.x * 0.8 + vW.y * 0.35 - mod(uTime * 0.9, 5.0) + 2.5;
        float sweep = exp(-band * band * 10.0);
        float a = (f * 0.55 + sweep * 0.9) * uAlpha;
        vec3 col = mix(uColor, vec3(1.0), 0.55 + 0.45 * sweep);
        gl_FragColor = vec4(col * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  })
}

function hallmarkGeometry() {
  // small plate curved to sit on the inner wall (radius ~0.985), facing the centre
  const g = new THREE.PlaneGeometry(0.5, 0.16, 24, 1)
  const p = g.getAttribute('position') as THREE.BufferAttribute
  const r = 0.97
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) / r
    p.setXYZ(i, Math.sin(a) * r, p.getY(i), -Math.cos(a) * r)
  }
  g.computeVertexNormals()
  return g
}

function ExplodedScene({ progressRef, onPartsProjected, el }: ExplodedRingProps & { el: RefObject<HTMLElement | null> }) {
  const body = getRingParts('dome', 'none', 1.6, 5)
  const engr = getRingParts('thin', 'stars', 1.5, 97)
  const res = useMemo(() => {
    const hm = getHallmarkTextures()
    const plate = silverMaterial(undefined, { roughness: 0.22, side: THREE.DoubleSide })
    plate.map = hm.map
    plate.bumpMap = hm.bump
    plate.bumpScale = 2.5
    return { sweep: makeSweepMaterial(), plate, plateGeo: hallmarkGeometry() }
  }, [])
  useEffect(
    () => () => {
      res.sweep.dispose()
      res.plate.dispose()
      res.plateGeo.dispose()
    },
    [res],
  )

  const parts = useRef<(THREE.Group | null)[]>([])
  const inner = useRef<(THREE.Group | null)[]>([])
  const cam = useRef<THREE.PerspectiveCamera>(null)
  const st = useRef({ spin: 0, last: '' })
  const tmp = useMemo(() => ({ v: new THREE.Vector3(), right: new THREE.Vector3() }), [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const p = THREE.MathUtils.clamp(progressRef.current ?? 0, 0, 1)
    const tri = 1 - Math.abs(2 * p - 1)
    const e = tri * tri * (3 - 2 * tri)
    st.current.spin += dt * 0.18
    const c = cam.current
    if (!c) return
    const tv = Math.tan(THREE.MathUtils.degToRad(FOV) / 2)
    const d = Math.max((1.25 + 1.75 * e + 0.4) / tv, 1.5 / (tv * (c.aspect || 1)))
    c.position.set(0, 0.6, d)
    c.lookAt(0, 0, 0)
    c.updateMatrixWorld()
    for (let i = 0; i < 4; i++) {
      const g = parts.current[i]
      const r = inner.current[i]
      if (!g || !r) continue
      g.position.y = OFFSETS[i] * e
      r.rotation.set(TILT + (i - 1.5) * 0.07 * e, st.current.spin + (i - 1.5) * 0.25 * e, (i % 2 ? 1 : -1) * 0.06 * e)
    }
    // hallmark turns to face the viewer when separated
    const h = inner.current[3]
    if (h) {
      h.rotation.x = THREE.MathUtils.lerp(TILT, TILT + 0.9, e)
      h.scale.setScalar(1 + 1.6 * e)
    }
    res.sweep.uniforms.uAlpha.value = 0.55 + 0.45 * e

    if (onPartsProjected && el.current) {
      const w = el.current.clientWidth
      const hgt = el.current.clientHeight
      tmp.right.setFromMatrixColumn(c.matrixWorld, 0)
      const out = parts.current.map((g, i) => {
        if (!g) return { x: 0, y: 0 }
        g.getWorldPosition(tmp.v)
        tmp.v.addScaledVector(tmp.right, i === 3 ? 0.35 + 0.8 * (1 - e) : 1.18)
        tmp.v.project(c)
        return { x: Math.round(((tmp.v.x + 1) / 2) * w * 10) / 10, y: Math.round(((1 - tmp.v.y) / 2) * hgt * 10) / 10 }
      })
      const key = out.map((o) => `${o.x},${o.y}`).join('|')
      if (key !== st.current.last) {
        st.current.last = key
        onPartsProjected(out)
      }
    }
  })

  const setPart = (i: number) => (o: THREE.Group | null) => void (parts.current[i] = o)
  const setInner = (i: number) => (o: THREE.Group | null) => void (inner.current[i] = o)

  return (
    <Stage fov={FOV} position={[0, 0, 10]} cameraRef={cam}>
      <group ref={setPart(0)}>
        <group ref={setInner(0)}>
          <mesh geometry={body.geometry} material={getPlainSilver()} />
        </group>
      </group>
      <group ref={setPart(1)}>
        <group ref={setInner(1)}>
          <mesh geometry={engr.geometry} material={engr.material} scale={[1.07, 0.92, 1.07]} />
        </group>
      </group>
      <group ref={setPart(2)}>
        <group ref={setInner(2)}>
          <mesh geometry={body.geometry} material={res.sweep} scale={[1.13, 1.06, 1.13]} />
        </group>
      </group>
      <group ref={setPart(3)}>
        <group ref={setInner(3)}>
          <mesh geometry={res.plateGeo} material={res.plate} />
        </group>
      </group>
    </Stage>
  )
}

export function ExplodedRing({ progressRef, className, onPartsProjected }: ExplodedRingProps) {
  const ref = useRef<HTMLElement>(null)
  if (!hasWebGL()) return <Fallback className={className} />
  return (
    <View ref={ref as RefObject<HTMLElement>} className={cx(s.box, className)} index={2} aria-hidden>
      <ExplodedScene progressRef={progressRef} onPartsProjected={onPartsProjected} el={ref} />
    </View>
  )
}
