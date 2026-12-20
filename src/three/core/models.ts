// Procedural jewelry: one template Group per product id, built lazily and cached at module level.
// Views clone the template (geometry/material/texture are shared, never recreated).
import * as THREE from 'three'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { ModelSpec, Product } from '../../data/products'
import {
  StadiumCurve,
  bendGeometry,
  crescentPoints,
  latheFromProfile,
  ringProfile,
  sweepGeometry,
  teardropPoints,
} from './geometry'
import { mulberry32 } from './rand'
import { bakeSurface, type Engraving } from './textures'
import { getOxidised, getPlainSilver, silverMaterial } from './materials'
import { createGlints } from './glints'

export interface Fit {
  center: THREE.Vector3
  /** max distance from the vertical (spin) axis through center */
  radiusXZ: number
  /** max |y - center.y| */
  halfH: number
}

export interface ModelTemplate {
  object: THREE.Group
  fit: Fit
}

type Spec = ModelSpec & { seed: number }

const cache = new Map<string, ModelTemplate>()

export function getModel(product: Pick<Product, 'id' | 'model'>): ModelTemplate {
  let m = cache.get(product.id)
  if (!m) {
    m = buildModel(product.model)
    cache.set(product.id, m)
  }
  return m
}

// ———————————————————————————————————————— rings

const ringCache = new Map<string, { geometry: THREE.BufferGeometry; material: THREE.MeshPhysicalMaterial; profileH: number }>()

/** Lathe ring with baked engraving. Shared by product views, hero and exploded view. */
export function getRingParts(profile: 'knife' | 'band' | 'dome' | 'thin', engraving: Engraving, width: number, seed: number) {
  const key = `${profile}|${engraving}|${width}|${seed}`
  let r = ringCache.get(key)
  if (r) return r
  const h = 0.36 * width
  const t = profile === 'knife' ? 0.1 : profile === 'band' ? 0.12 : profile === 'thin' ? 0.07 : 0.14
  const prof = ringProfile(profile, h, t)
  const geometry = latheFromProfile(prof.points, 192)
  const circ = Math.PI * 2 * (1 + t)
  const maps = bakeSurface({ engraving, seed, lenU: circ, lenV: prof.perimeter, outer: prof.outer, ridgeV: prof.ridgeV })
  const material = silverMaterial(maps, {
    roughness: engraving === 'hammered' ? 0.3 : 0.24,
  })
  if (engraving === 'hammered') material.normalScale.set(1.4, 1.4)
  r = { geometry, material, profileH: h }
  ringCache.set(key, r)
  return r
}

function buildRing(spec: Extract<Spec, { kind: 'ring' }>, root: THREE.Group) {
  const pose = new THREE.Group()
  pose.rotation.set(-1.08, 0, 0.32)
  root.add(pose)
  if (spec.profile === 'double') {
    const p = getRingParts('dome', spec.engraving, spec.width * 0.48, spec.seed)
    const gap = p.profileH * 0.5 + 0.035
    const a = new THREE.Mesh(p.geometry, p.material)
    a.position.y = gap
    const b = new THREE.Mesh(p.geometry, p.material)
    b.position.y = -gap
    b.rotation.y = 1.3
    pose.add(a, b)
  } else if (spec.profile === 'signet') {
    const p = getRingParts('band', spec.engraving, spec.width, spec.seed)
    pose.add(new THREE.Mesh(p.geometry, p.material))
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 64), getPlainSilver())
    top.rotation.x = Math.PI / 2
    top.position.z = 1.12
    pose.add(top)
  } else {
    const p = getRingParts(spec.profile, spec.engraving, spec.width, spec.seed)
    pose.add(new THREE.Mesh(p.geometry, p.material))
  }
}

// ———————————————————————————————————————— chains

const linkGeoCache = new Map<string, THREE.BufferGeometry>()
function linkGeometry(a: number, R: number, wire: number, square = 0, flat = 1) {
  const key = [a, R, wire, square, flat].join('|')
  let g = linkGeoCache.get(key)
  if (!g) {
    g = sweepGeometry(new StadiumCurve(a, R, square), 56, 14, true, (_t, phi) => [Math.cos(phi) * wire, Math.sin(phi) * wire * flat])
    linkGeoCache.set(key, g)
  }
  return g
}

const _m = new THREE.Matrix4()
const _r = new THREE.Matrix4()
const _p = new THREE.Vector3()

/** Lays interlocking links along a curve as one InstancedMesh. mode 'cable' alternates 90°, 'rope' spirals. */
function chainAlong(
  curve: THREE.Curve<THREE.Vector3>,
  closed: boolean,
  geo: THREE.BufferGeometry,
  pitch: number,
  mode: 'cable' | 'rope',
  material: THREE.Material,
) {
  const length = curve.getLength()
  const count = Math.max(2, Math.floor(length / pitch))
  const frames = curve.computeFrenetFrames(count, closed)
  const mesh = new THREE.InstancedMesh(geo, material, count)
  for (let i = 0; i < count; i++) {
    const t = i / count
    curve.getPointAt(closed ? t : Math.min(1, t * (count / (count - 1))), _p)
    const T = frames.tangents[i]
    const N = frames.normals[i]
    const B = frames.binormals[i]
    if (mode === 'cable') {
      if (i % 2 === 0) _m.makeBasis(T, N, B)
      else _m.makeBasis(T, B, N.clone().negate())
    } else {
      _m.makeBasis(T, N, B)
      _r.makeRotationX(i * ((Math.PI * 2) / 5))
      _m.multiply(_r)
      _r.makeRotationZ(0.62)
      _m.multiply(_r)
    }
    _m.setPosition(_p)
    mesh.setMatrixAt(i, _m)
  }
  mesh.instanceMatrix.needsUpdate = true
  mesh.computeBoundingBox()
  mesh.computeBoundingSphere()
  return mesh
}

/** Necklace path: a loop around an invisible neck, the front droops into a soft U. */
function necklaceCurve(rx = 0.95, rz = 0.72, drop = 1.05) {
  const pts: THREE.Vector3[] = []
  const n = 48
  for (let i = 0; i < n; i++) {
    const th = (i / n) * Math.PI * 2
    const front = Math.max(0, Math.cos(th))
    pts.push(new THREE.Vector3(rx * Math.sin(th) * (1 - 0.12 * front), -drop * front ** 2.2, rz * Math.cos(th)))
  }
  return new THREE.CatmullRomCurve3(pts, true, 'centripetal')
}

function buildChain(spec: Extract<Spec, { kind: 'chain' }>, root: THREE.Group) {
  const pose = new THREE.Group()
  pose.rotation.set(0.42, 0, 0)
  root.add(pose)
  const k = spec.thickness
  const curve = necklaceCurve()
  const mat = getPlainSilver()
  if (spec.link === 'rope') {
    const wire = 0.0105 * Math.sqrt(k / 0.7)
    const a = 0.012
    const R = 0.026
    pose.add(chainAlong(curve, true, linkGeometry(a, R, wire), 0.021, 'rope', mat))
  } else {
    const wire = 0.014 * k
    const R = wire * 2.35
    const a = R * (spec.link === 'box' ? 0.3 : 0.75)
    pose.add(chainAlong(curve, true, linkGeometry(a, R, wire, spec.link === 'box' ? 0.6 : 0), 2 * a + R, 'cable', mat))
  }
  // clasp: small polished spring ring at the back
  const clasp = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.014, 16, 48), mat)
  clasp.position.set(0, 0, -0.72)
  pose.add(clasp)
}

// ———————————————————————————————————————— pendants & earrings helpers

function bail(material: THREE.Material, r = 0.085, tube = 0.024) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 20, 64), material)
  m.rotation.y = Math.PI / 2
  return m
}

function earHook(material: THREE.Material, scale = 1) {
  const c = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.18, 0.01),
      new THREE.Vector3(0.02, 0.4, -0.02),
      new THREE.Vector3(0, 0.55, -0.16),
      new THREE.Vector3(-0.02, 0.46, -0.36),
      new THREE.Vector3(-0.02, 0.2, -0.44),
    ].map((v) => v.multiplyScalar(scale)),
  )
  return new THREE.Mesh(new THREE.TubeGeometry(c, 64, 0.013 * scale, 10, false), material)
}

function buildPendant(spec: Extract<Spec, { kind: 'pendant' }>, root: THREE.Group) {
  const pose = new THREE.Group()
  root.add(pose)
  const polish = getPlainSilver()
  let top = 0
  if (spec.shape === 'moon') {
    const pts = crescentPoints(1, 0.8, 0.46, 0.2, 200)
    const shape = new THREE.Shape(pts)
    let g: THREE.BufferGeometry = new THREE.ExtrudeGeometry(shape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 6,
      curveSegments: 64,
    })
    g.translate(0, 0, -0.04)
    g.rotateZ(0.5)
    g = toCreasedNormals(g, 0.5)
    bendGeometry(g, 0.14)
    g.computeBoundingBox()
    top = g.boundingBox!.max.y
    // caps oxidised (group 0), bevelled edge mirror-polished (group 1): it catches light only on its edge
    const mesh = new THREE.Mesh(g, [getOxidised(), polish])
    // find x of the topmost vertex for the bail
    const p = g.getAttribute('position')
    let tx = 0
    let best = -Infinity
    for (let i = 0; i < p.count; i++)
      if (p.getY(i) > best) {
        best = p.getY(i)
        tx = p.getX(i)
      }
    pose.add(mesh)
    const b = bail(polish)
    b.position.set(tx, top + 0.06, -0.02)
    pose.add(b)
    addPendantChain(pose, new THREE.Vector3(tx, top + 0.14, -0.02))
    pose.rotation.set(0.1, -0.35, 0)
  } else {
    // eclipse: polished disc partially covering an oxidised one
    const disc = (r: number, th: number, dome: number) => {
      const pts: THREE.Vector2[] = []
      const n = 36
      const rr = r - th / 2
      // CCW for outward lathe normals: back face axis → rim, round rim, front dome rim → axis
      for (let i = 0; i <= n; i++) {
        const x = rr * (i / n)
        pts.push(new THREE.Vector2(Math.max(x, 1e-4), -th / 2 - dome * 0.3 * (1 - (x / r) ** 2)))
      }
      for (let i = 1; i < n; i++) {
        const a = -Math.PI / 2 + Math.PI * (i / n)
        pts.push(new THREE.Vector2(rr + Math.cos(a) * (th / 2), Math.sin(a) * (th / 2)))
      }
      for (let i = 0; i <= n; i++) {
        const x = rr * (1 - i / n)
        pts.push(new THREE.Vector2(Math.max(x, 1e-4), th / 2 + dome * (1 - (x / r) ** 2)))
      }
      const g = new THREE.LatheGeometry(pts, 128)
      g.rotateX(Math.PI / 2)
      return g
    }
    const back = new THREE.Mesh(disc(0.72, 0.07, 0.03), getOxidised())
    back.position.set(-0.3, 0.26, -0.09)
    const front = new THREE.Mesh(disc(0.7, 0.08, 0.07), polish)
    front.position.set(0.12, -0.1, 0.02)
    pose.add(back, front)
    top = 0.26 + 0.72
    const b = bail(polish)
    b.position.set(-0.3, top + 0.06, -0.09)
    pose.add(b)
    addPendantChain(pose, new THREE.Vector3(-0.3, top + 0.14, -0.09))
    pose.rotation.set(0.05, 0.35, 0)
  }
}

function addPendantChain(parent: THREE.Object3D, at: THREE.Vector3) {
  const c = new THREE.CatmullRomCurve3([
    new THREE.Vector3(at.x - 0.75, at.y + 1.05, at.z - 0.35),
    new THREE.Vector3(at.x - 0.28, at.y + 0.4, at.z - 0.05),
    at.clone(),
    new THREE.Vector3(at.x + 0.28, at.y + 0.4, at.z - 0.05),
    new THREE.Vector3(at.x + 0.75, at.y + 1.05, at.z - 0.35),
  ])
  const wire = 0.0095
  const R = wire * 2.4
  const a = R * 0.7
  const mesh = chainAlong(c, false, linkGeometry(a, R, wire), 2 * a + R, 'cable', getPlainSilver())
  mesh.userData.noFit = true
  parent.add(mesh)
}

function buildEarring(spec: Extract<Spec, { kind: 'earring' }>, root: THREE.Group) {
  const polish = getPlainSilver()
  const one = (phase: number) => {
    const g = new THREE.Group()
    if (spec.shape === 'orbit') {
      const R = 0.62
      g.add(new THREE.Mesh(new THREE.TorusGeometry(R, 0.022, 24, 200), polish))
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.11, 48, 32), polish)
      s.name = 'glider'
      s.userData = { R, phase }
      s.position.set(Math.cos(phase - Math.PI / 2) * R, Math.sin(phase - Math.PI / 2) * R, 0)
      g.add(s)
      const h = earHook(polish, 1.05)
      h.position.y = R
      g.add(h)
    } else {
      const lathe = new THREE.LatheGeometry(teardropPoints(1.05, 0.44), 128)
      const drop = new THREE.Mesh(lathe, polish)
      g.add(drop)
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 16, 48), polish)
      ring.position.y = 0.58
      ring.rotation.y = Math.PI / 2
      g.add(ring)
      const h = earHook(polish, 0.9)
      h.position.y = 0.63
      g.add(h)
      g.position.y = -0.2
    }
    return g
  }
  const pose = new THREE.Group()
  root.add(pose)
  const l = one(0.3)
  l.position.x -= 0.72
  l.rotation.y = 0.45
  const r = one(2.2)
  r.position.x += 0.72
  r.position.y -= 0.12
  r.rotation.y = -0.35
  pose.add(l, r)
  pose.rotation.x = 0.12
}

function buildBracelet(spec: Extract<Spec, { kind: 'bracelet' }>, root: THREE.Group) {
  const pose = new THREE.Group()
  pose.rotation.set(0.62, 0.3, 0.12)
  root.add(pose)
  const polish = getPlainSilver()
  if (spec.style === 'cuff') {
    const gap = 1.15
    const rx = 1
    const rz = 0.8
    const turns = 7
    const geo = sweepGeometry(new FnCurve((t, target) => {
      const th = gap / 2 + (Math.PI * 2 - gap) * t
      return target.set(rx * Math.sin(th), 0, rz * Math.cos(th))
    }), 420, 36, false, (t, phi) => {
      const taper = 0.86 + 0.14 * Math.sin(Math.PI * t)
      const lobes = 1 + 0.2 * Math.cos(3 * (phi + t * turns * Math.PI * 2))
      const r = 0.085 * taper * lobes
      return [Math.cos(phi) * r * 0.9, Math.sin(phi) * r * 1.15]
    })
    pose.add(new THREE.Mesh(geo, polish))
    const ball = new THREE.SphereGeometry(0.1, 40, 28)
    for (const th of [gap / 2, Math.PI * 2 - gap / 2]) {
      const b = new THREE.Mesh(ball, polish)
      b.position.set(rx * Math.sin(th), 0, rz * Math.cos(th))
      pose.add(b)
    }
  } else {
    const R = 0.95
    const N = 20
    const pitch = (2 * Math.PI * R) / N
    const Rl = pitch * 0.42
    const a = (pitch - Rl) / 2
    const circle = new THREE.EllipseCurve(0, 0, R, R * 0.86, 0, Math.PI * 2, false, 0)
    const curve = new FnCurve((t, target) => {
      const p = circle.getPoint(t)
      return target.set(p.x, 0, p.y)
    })
    const geo = linkGeometry(a, Rl, 0.034, 0, 0.42)
    pose.add(chainAlong(curve, true, geo, curve.getLength() / N, 'cable', polish))
  }
}

/** Curve from a plain function. */
class FnCurve extends THREE.Curve<THREE.Vector3> {
  fn: (t: number, target: THREE.Vector3) => THREE.Vector3
  constructor(fn: (t: number, target: THREE.Vector3) => THREE.Vector3) {
    super()
    this.fn = fn
  }
  getPoint(t: number, target = new THREE.Vector3()) {
    return this.fn(t, target)
  }
}

// ———————————————————————————————————————— assembly

function buildModel(spec: Spec): ModelTemplate {
  const root = new THREE.Group()
  switch (spec.kind) {
    case 'ring':
      buildRing(spec, root)
      break
    case 'chain':
      buildChain(spec, root)
      break
    case 'pendant':
      buildPendant(spec, root)
      break
    case 'earring':
      buildEarring(spec, root)
      break
    case 'bracelet':
      buildBracelet(spec, root)
      break
  }
  root.updateMatrixWorld(true)
  const fit = computeFit(root)
  // recentre so the spin axis passes through the visual centre
  for (const c of root.children) c.position.sub(fit.center)
  root.updateMatrixWorld(true)
  fit.center.set(0, 0, 0)
  const glints = createGlints(root, spec.kind === 'chain' ? 160 : 110, mulberry32(spec.seed * 7 + 1))
  root.add(glints)
  return { object: root, fit }
}

const _v = new THREE.Vector3()
const _im = new THREE.Matrix4()
function forEachVertex(root: THREE.Object3D, fn: (v: THREE.Vector3) => void, skipNoFit = true) {
  root.traverse((o) => {
    if (skipNoFit && o.userData.noFit) return
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    let p: THREE.Object3D | null = mesh
    while (p) {
      if (p.userData.noFit) return
      p = p.parent
    }
    const pos = mesh.geometry.getAttribute('position')
    const step = Math.max(1, Math.floor(pos.count / 1500))
    const inst = (o as THREE.InstancedMesh).isInstancedMesh ? (o as THREE.InstancedMesh) : null
    const n = inst ? inst.count : 1
    for (let k = 0; k < n; k++) {
      if (inst) inst.getMatrixAt(k, _im)
      for (let i = 0; i < pos.count; i += step) {
        _v.fromBufferAttribute(pos, i)
        if (inst) _v.applyMatrix4(_im)
        _v.applyMatrix4(mesh.matrixWorld)
        fn(_v)
      }
    }
  })
}

export function computeFit(root: THREE.Object3D): Fit {
  const box = new THREE.Box3()
  forEachVertex(root, (v) => box.expandByPoint(v))
  const center = box.getCenter(new THREE.Vector3())
  let radiusXZ = 0
  let halfH = 0
  forEachVertex(root, (v) => {
    radiusXZ = Math.max(radiusXZ, Math.hypot(v.x - center.x, v.z - center.z))
    halfH = Math.max(halfH, Math.abs(v.y - center.y))
  })
  return { center, radiusXZ, halfH }
}

/** Distance for a perspective camera (vertical fov in degrees) to fit a spinning object into a viewport. */
export function fitDistance(fit: Fit, fov: number, aspect: number, margin = 1.12) {
  const tv = Math.tan(THREE.MathUtils.degToRad(fov) / 2)
  const dV = (fit.halfH * margin) / tv + fit.radiusXZ * 0.5
  const dH = (fit.radiusXZ * margin) / (tv * aspect) + fit.radiusXZ * 0.6
  return Math.max(dV, dH)
}
