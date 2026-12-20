// Silver particle swarm that converges onto a mesh surface (hero + thanks rings).
import * as THREE from 'three'
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js'
import { KEY_DIR } from './env'
import { shared } from './glints'
import { mulberry32 } from './rand'

const vertex = /* glsl */ `
  attribute vec3 aStart;
  attribute vec4 aRand; // x delay, y size, z phase, w speed
  uniform float uTime;
  uniform float uProgress;
  uniform float uOpacity;
  uniform float uBreath;
  uniform float uPixelRatio;
  uniform float uSize;
  uniform vec3 uLight;
  varying float vAlpha;
  varying float vLit;

  vec3 rotY(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }

  void main() {
    float l = clamp((uProgress - aRand.x * 0.5) / 0.5, 0.0, 1.0);
    float e = l < 0.5 ? 4.0 * l * l * l : 1.0 - pow(-2.0 * l + 2.0, 3.0) / 2.0;
    vec3 start = rotY(aStart, (1.0 - e) * (2.2 + aRand.w * 2.0));
    vec3 jitter = vec3(sin(uTime * (0.6 + aRand.w) + aRand.z), cos(uTime * (0.5 + aRand.w) + aRand.z * 1.7), sin(uTime * 0.7 + aRand.z * 2.3));
    vec3 pos = mix(start, position, e) + jitter * (1.0 - e) * 0.18;
    float br = sin(uTime * 1.05 + position.y * 2.5 + aRand.z * 0.4);
    pos += normal * uBreath * (0.035 + 0.025 * br);
    pos += jitter * uBreath * 0.012;

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    vec3 n = normalize(normalMatrix * normal);
    vec3 L = normalize((viewMatrix * vec4(uLight, 0.0)).xyz);
    vec3 V = normalize(-mv.xyz);
    float diff = pow(max(dot(n, L), 0.0), 1.2);
    float spec = pow(max(dot(reflect(-L, n), V), 0.0), 18.0);
    float rim = pow(1.0 - abs(dot(n, V)), 3.0);
    vLit = mix(0.55, 0.18 + 0.6 * diff + 1.3 * spec + 0.5 * rim, e);
    float tw = 0.6 + 0.4 * sin(uTime * (1.6 + aRand.w * 3.0) + aRand.z * 6.0);
    vAlpha = uOpacity * tw * mix(0.7, 1.0, e);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * aRand.y * uPixelRatio / -mv.z * mix(1.5, 1.0, e);
  }
`

const fragment = /* glsl */ `
  varying float vAlpha;
  varying float vLit;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.05, d);
    a *= a;
    vec3 col = mix(vec3(0.55, 0.6, 0.7), vec3(0.96, 0.98, 1.0), clamp(vLit, 0.0, 1.0)) * (0.35 + vLit);
    gl_FragColor = vec4(col * a * vAlpha, a * vAlpha);
  }
`

export function createParticles(geometry: THREE.BufferGeometry, count: number, seed = 7, size = 34, spread = 1) {
  const sampler = new MeshSurfaceSampler(new THREE.Mesh(geometry)).build()
  const rnd = mulberry32(seed)
  const pos = new Float32Array(count * 3)
  const nor = new Float32Array(count * 3)
  const start = new Float32Array(count * 3)
  const rand = new Float32Array(count * 4)
  const p = new THREE.Vector3()
  const n = new THREE.Vector3()
  for (let i = 0; i < count; i++) {
    sampler.sample(p, n)
    pos.set([p.x, p.y, p.z], i * 3)
    nor.set([n.x, n.y, n.z], i * 3)
    // scattered in darkness: a wide, flattened shell around the ring
    const th = rnd() * Math.PI * 2
    const ph = Math.acos(2 * rnd() - 1)
    const r = (2.4 + Math.pow(rnd(), 0.7) * 6) * spread
    start.set([Math.sin(ph) * Math.cos(th) * r * 1.3, Math.cos(ph) * r * 0.55, Math.sin(ph) * Math.sin(th) * r], i * 3)
    // delay sweeps around the ring so it assembles like a closing orbit
    const ang = (Math.atan2(p.z, p.x) + Math.PI) / (Math.PI * 2)
    rand.set([Math.min(1, ang * 0.55 + rnd() * 0.45), 0.6 + rnd() * rnd() * 1.6, rnd() * 100, rnd()], i * 4)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  g.setAttribute('aStart', new THREE.BufferAttribute(start, 3))
  g.setAttribute('aRand', new THREE.BufferAttribute(rand, 4))
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uPixelRatio: shared.uPixelRatio,
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uBreath: { value: 0 },
      uSize: { value: size },
      uLight: { value: KEY_DIR.clone() },
    },
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  })
  const points = new THREE.Points(g, material)
  points.frustumCulled = false
  points.renderOrder = 5
  return {
    points,
    material,
    dispose: () => {
      g.dispose()
      material.dispose()
    },
  }
}
