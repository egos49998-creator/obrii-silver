// Fake bloom that survives drei <View> scissoring: star-shaped additive glints that ignite only where the
// surface mirrors the key light into the camera (computed per vertex on the GPU, no CPU work per frame).
import * as THREE from 'three'
import { KEY_DIR } from './env'

/** Global uniforms updated once per frame by SharedCanvas. */
export const shared = {
  uTime: { value: 0 },
  uPixelRatio: { value: 1 },
}

let glintMat: THREE.ShaderMaterial | null = null
export function getGlintMaterial() {
  if (glintMat) return glintMat
  glintMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uPixelRatio: shared.uPixelRatio,
      uLight: { value: KEY_DIR.clone() },
      uSize: { value: 34 },
    },
    vertexShader: /* glsl */ `
      attribute float aRand;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uSize;
      uniform vec3 uLight;
      varying float vI;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position + normal * 0.012, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        vec3 L = normalize((viewMatrix * vec4(uLight, 0.0)).xyz);
        vec3 V = normalize(-mv.xyz);
        vec3 R = reflect(-L, n);
        float s = pow(max(dot(R, V), 0.0), 70.0);
        float tw = 0.55 + 0.45 * sin(uTime * (1.3 + aRand) + aRand * 40.0);
        vI = s * tw;
        gl_Position = projectionMatrix * mv;
        gl_PointSize = vI < 0.03 ? 0.0 : uSize * uPixelRatio * (0.5 + 0.5 * vI) * (0.6 + aRand * 0.7);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vI;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r = length(p);
        float core = exp(-r * r * 22.0);
        float halo = exp(-r * r * 4.0) * 0.18;
        float rays = exp(-abs(p.x) * 34.0) * exp(-abs(p.y) * 2.6) + exp(-abs(p.y) * 34.0) * exp(-abs(p.x) * 2.6);
        float a = (core + halo + rays * 0.55) * vI * (1.0 - smoothstep(0.85, 1.0, r));
        gl_FragColor = vec4(vec3(0.93, 0.96, 1.0) * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  })
  return glintMat
}

const _v = new THREE.Vector3()
const _n = new THREE.Vector3()
const _im = new THREE.Matrix4()
const _nm = new THREE.Matrix3()

/** Picks random surface vertices (with normals) from all meshes under root, in root space. */
export function createGlints(root: THREE.Object3D, count: number, rnd: () => number) {
  const meshes: THREE.Mesh[] = []
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh)
  })
  const pos: number[] = []
  const nor: number[] = []
  const rand: number[] = []
  for (let k = 0; k < count && meshes.length; k++) {
    const mesh = meshes[Math.floor(rnd() * meshes.length)]
    const pa = mesh.geometry.getAttribute('position')
    const na = mesh.geometry.getAttribute('normal')
    if (!na) continue
    const i = Math.floor(rnd() * pa.count)
    _v.fromBufferAttribute(pa, i)
    _n.fromBufferAttribute(na, i)
    const inst = (mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh) : null
    if (inst) {
      inst.getMatrixAt(Math.floor(rnd() * inst.count), _im)
      _v.applyMatrix4(_im)
      _n.transformDirection(_im)
    }
    _v.applyMatrix4(mesh.matrixWorld)
    _nm.getNormalMatrix(mesh.matrixWorld)
    _n.applyMatrix3(_nm).normalize()
    pos.push(_v.x, _v.y, _v.z)
    nor.push(_n.x, _n.y, _n.z)
    rand.push(rnd())
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('aRand', new THREE.Float32BufferAttribute(rand, 1))
  const pts = new THREE.Points(g, getGlintMaterial())
  pts.name = 'glints'
  pts.userData.noFit = true
  pts.renderOrder = 10
  pts.frustumCulled = false
  return pts
}
