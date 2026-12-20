// CONTRACT — owner: 3D agent. Full-bleed GLSL "molten silver". Fills its parent (position:absolute; inset:0).
// Domain-warped fbm height → screen-space normals → fake night-studio reflection in silver tones.
import { View } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import * as THREE from 'three'
import { hasWebGL, isMobile, prefersReducedMotion } from '../lib/device'
import { cx } from './core/cx'
import { shared } from './core/glints'
import s from './three.module.css'

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`

const fragment = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform vec2 uRes;
  uniform vec2 uMouse;
  varying vec2 vUv;

  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
    for (int i = 0; i < OCTAVES; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
    return v;
  }
  float heightAt(vec2 p, float t) {
    vec2 q = vec2(fbm(p + vec2(0.0, t * 0.05)), fbm(p + vec2(5.2, 1.3) - t * 0.04));
    vec2 r = vec2(fbm(p + 2.6 * q + vec2(1.7, 9.2) + t * 0.06), fbm(p + 2.6 * q + vec2(8.3, 2.8) - t * 0.03));
    return fbm(p + 2.2 * r);
  }
  vec3 env(vec3 R) {
    vec3 c = vec3(0.018, 0.018, 0.022);
    c += vec3(0.11, 0.115, 0.13) * smoothstep(-0.2, 0.9, R.y);                       // sky dome
    c += vec3(0.85, 0.9, 1.0) * exp(-pow((R.x + 0.45) / 0.07, 2.0)) * smoothstep(-0.4, 0.6, R.y); // key strip
    c += vec3(0.55, 0.6, 0.68) * exp(-pow((R.x - 0.62) / 0.04, 2.0));               // rim strip
    c += vec3(0.75, 0.83, 1.0) * pow(max(dot(R, normalize(vec3(-0.35, 0.55, 0.75))), 0.0), 90.0) * 2.2; // moon
    c += vec3(0.91, 0.70, 0.48) * pow(max(dot(R, normalize(vec3(0.7, -0.35, 0.6))), 0.0), 24.0) * 0.12; // candle
    return c;
  }
  void main() {
    float aspect = uRes.x / max(uRes.y, 1.0);
    vec2 p = (vUv - 0.5) * vec2(aspect, 1.0) * 1.25;
    float t = uTime;
    vec2 m = (uMouse - 0.5) * vec2(aspect, 1.0) * 1.25;
    float md = length(p - m);
    float h = heightAt(p * 0.9, t);
    h += 0.12 * exp(-md * md * 3.0);                            // the cursor warms a soft swell
    vec2 grad = vec2(dFdx(h), dFdy(h)) * uRes.y * 0.11;
    vec3 n = normalize(vec3(-grad, 1.0));
    vec3 R = reflect(vec3(0.0, 0.0, -1.0), n);
    R.z = -R.z;
    vec3 col = env(R) * vec3(0.95, 0.97, 1.0);
    float fres = pow(1.0 - n.z, 2.0);
    col += fres * vec3(0.12, 0.13, 0.15);
    col *= 0.75 + 0.5 * h;
    float vig = smoothstep(1.25, 0.25, length((vUv - 0.5) * vec2(aspect * 0.8, 1.0)));
    col *= 0.35 + 0.65 * vig;
    // soft top/bottom edges: the block dissolves into the page instead of ending on a hard line
    float edge = smoothstep(0.0, 0.2, vUv.y) * smoothstep(0.0, 0.2, 1.0 - vUv.y);
    gl_FragColor = vec4(col, edge);
  }
`

function Molten({ el }: { el: RefObject<HTMLElement | null> }) {
  const mat = useMemo(() => {
    const low = isMobile()
    return new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uMouse: { value: new THREE.Vector2(0.5, 0.5) } },
      defines: { OCTAVES: low ? 3 : 5 },
      vertexShader: vertex,
      fragmentShader: fragment,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      toneMapped: false,
    })
  }, [])
  const geo = useMemo(() => new THREE.PlaneGeometry(2, 2), [])
  useEffect(() => () => (mat.dispose(), geo.dispose()), [mat, geo])
  const mouse = useRef({ x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, reduced: prefersReducedMotion() })

  useEffect(() => {
    const on = (e: PointerEvent) => {
      const r = el.current?.getBoundingClientRect()
      if (!r) return
      mouse.current.tx = (e.clientX - r.left) / r.width
      mouse.current.ty = 1 - (e.clientY - r.top) / r.height
    }
    window.addEventListener('pointermove', on, { passive: true })
    return () => window.removeEventListener('pointermove', on)
  }, [el])

  useFrame((state, delta) => {
    const m = mouse.current
    const k = 1 - Math.exp(-Math.min(delta, 0.05) * 1.5)
    m.x += (m.tx - m.x) * k
    m.y += (m.ty - m.y) * k
    mat.uniforms.uMouse.value.set(m.x, m.y)
    mat.uniforms.uTime.value = m.reduced ? 12 : shared.uTime.value * 0.6
    const dpr = state.gl.getPixelRatio()
    const e = el.current
    if (e) mat.uniforms.uRes.value.set(e.clientWidth * dpr, e.clientHeight * dpr)
  })
  return <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={-10} />
}

export function MoltenSilverShader({ className }: { className?: string }) {
  const ref = useRef<HTMLElement>(null)
  if (!hasWebGL()) return <div className={cx(s.fill, s.molten, className)} />
  return (
    <View ref={ref as RefObject<HTMLElement>} className={cx(s.fill, className)} index={1} aria-hidden>
      <Molten el={ref} />
    </View>
  )
}
