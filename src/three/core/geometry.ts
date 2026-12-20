// Procedural geometry primitives for the jewelry models (no external assets).
import * as THREE from 'three'

type V2 = THREE.Vector2

/** Chaikin corner cutting on a closed polygon — softens sharp corners like a hand-polished edge. */
export function chaikinClosed(pts: V2[], iterations: number): V2[] {
  let cur = pts
  for (let k = 0; k < iterations; k++) {
    const next: V2[] = []
    for (let i = 0; i < cur.length; i++) {
      const a = cur[i]
      const b = cur[(i + 1) % cur.length]
      next.push(new THREE.Vector2().lerpVectors(a, b, 0.25), new THREE.Vector2().lerpVectors(a, b, 0.75))
    }
    cur = next
  }
  return cur
}

/** Resample a closed polyline to `n` points evenly spaced by arc length. Returned list is open (first ≠ last). */
export function resampleClosed(pts: V2[], n: number): { points: V2[]; length: number } {
  const segs: number[] = []
  let total = 0
  for (let i = 0; i < pts.length; i++) {
    const d = pts[i].distanceTo(pts[(i + 1) % pts.length])
    segs.push(d)
    total += d
  }
  const out: V2[] = []
  let seg = 0
  let acc = 0
  for (let k = 0; k < n; k++) {
    const target = (k / n) * total
    while (acc + segs[seg] < target && seg < segs.length - 1) {
      acc += segs[seg]
      seg++
    }
    const t = segs[seg] > 0 ? (target - acc) / segs[seg] : 0
    out.push(new THREE.Vector2().lerpVectors(pts[seg], pts[(seg + 1) % pts.length], t))
  }
  return { points: out, length: total }
}

export interface RingProfile {
  /** closed profile in (radius, height), CCW: outer surface traced upwards */
  points: V2[]
  /** profile perimeter (world units) */
  perimeter: number
  /** per-sample outward-ness 0..1 (1 = outer visible surface) */
  outer: Float32Array
  /** v (0..1) of the highest outer point (ridge) */
  ridgeV: number
}

/**
 * Ring cross-section. Inner radius 1. `h` = band height (along the axis), `t` = wall thickness.
 * The returned profile starts at the outer-bottom corner and runs CCW so LatheGeometry normals face out.
 */
export function ringProfile(kind: 'knife' | 'band' | 'dome' | 'thin', h: number, t: number, samples = 160): RingProfile {
  const raw: V2[] = []
  const hh = h / 2
  const N = 28
  const P = (x: number, y: number) => raw.push(new THREE.Vector2(x, y))
  const comfort = (y: number) => 1 - 0.018 * (1 - (y / hh) ** 2) // slightly convex inside: comfort fit
  if (kind === 'knife') {
    const e = 0.035
    for (let i = 0; i <= N; i++) P(1 + e + (t * 1.7 - e) * (i / N), -hh + hh * (i / N))
    for (let i = 1; i <= N; i++) P(1 + t * 1.7 - (t * 1.7 - e) * (i / N), hh * (i / N))
  } else if (kind === 'band') {
    for (let i = 0; i <= N; i++) P(1 + t + 0.004 * Math.sin((i / N) * Math.PI), -hh + h * (i / N))
  } else {
    const e = kind === 'thin' ? 0.02 : 0.03
    for (let i = 0; i <= N; i++) {
      const a = -Math.PI / 2 + Math.PI * (i / N)
      P(1 + e + t * Math.cos(a) ** 0.85, hh * Math.sin(a))
    }
  }
  for (let i = 0; i <= N; i++) {
    const y = hh - h * (i / N)
    P(comfort(y), y)
  }
  // corners are softened by chaikin; dense sampling keeps curves faithful
  const soft = chaikinClosed(raw, 3)
  // rotate list so it starts nearest to the outer-bottom corner
  let start = 0
  let best = Infinity
  soft.forEach((p, i) => {
    const d = (p.y + hh) ** 2 * 400 - p.x
    if (d < best) {
      best = d
      start = i
    }
  })
  const rotated = soft.slice(start).concat(soft.slice(0, start))
  const { points, length } = resampleClosed(rotated, samples)
  const outer = new Float32Array(points.length)
  let ridge = 0
  let ridgeV = 0
  for (let i = 0; i < points.length; i++) {
    const a = points[(i - 1 + points.length) % points.length]
    const b = points[(i + 1) % points.length]
    const dy = b.y - a.y
    const dx = b.x - a.x
    const len = Math.hypot(dx, dy) || 1
    const nx = dy / len // lathe normal x component
    outer[i] = Math.min(1, Math.max(0, (nx - 0.15) / 0.5))
    if (points[i].x > ridge) {
      ridge = points[i].x
      ridgeV = i / points.length
    }
  }
  return { points, perimeter: length, outer, ridgeV }
}

/** Closed lathe (repeats the first profile point to close the loop). */
export function latheFromProfile(points: V2[], segments = 160) {
  const closed = points.concat([points[0].clone()])
  const g = new THREE.LatheGeometry(closed, segments)
  return g
}

/** Stadium (rounded-rect) closed curve in the XY plane: half straight length `a`, end radius `r`. */
export class StadiumCurve extends THREE.Curve<THREE.Vector3> {
  a: number
  r: number
  squareness: number
  constructor(a: number, r: number, squareness = 0) {
    super()
    this.a = a
    this.r = r
    this.squareness = squareness
  }
  getPoint(t: number, target = new THREE.Vector3()) {
    const { a, r } = this
    const L = 4 * a + 2 * Math.PI * r
    let s = t * L
    // straight top (+y) going -x → +x, right arc, straight bottom, left arc
    if (s < 2 * a) return target.set(-a + s, r, 0)
    s -= 2 * a
    if (s < Math.PI * r) {
      const ang = Math.PI / 2 - s / r
      return target.set(a + Math.cos(ang) * r * this.sq(ang), Math.sin(ang) * r * this.sq(ang), 0)
    }
    s -= Math.PI * r
    if (s < 2 * a) return target.set(a - s, -r, 0)
    s -= 2 * a
    const ang = -Math.PI / 2 - s / r
    return target.set(-a + Math.cos(ang) * r * this.sq(ang), Math.sin(ang) * r * this.sq(ang), 0)
  }
  private sq(ang: number) {
    if (!this.squareness) return 1
    // push the arc toward a square corner
    const c = Math.abs(Math.cos(ang))
    const s = Math.abs(Math.sin(ang))
    return 1 + this.squareness * (1 / Math.max(c, s) - 1)
  }
}

/**
 * Sweep a variable cross-section along a curve.
 * section(t, phi) returns radial offset (in the curve's normal/binormal plane) as [n, b].
 */
export function sweepGeometry(
  curve: THREE.Curve<THREE.Vector3>,
  tubular: number,
  radial: number,
  closed: boolean,
  section: (t: number, phi: number) => [number, number],
) {
  const frames = curve.computeFrenetFrames(tubular, closed)
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  const P = new THREE.Vector3()
  const rows = tubular
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular
    curve.getPointAt(t, P)
    const fi = Math.min(i, frames.normals.length - 1)
    const N = frames.normals[fi]
    const B = frames.binormals[fi]
    for (let j = 0; j <= radial; j++) {
      const phi = (j / radial) * Math.PI * 2
      const [n, b] = section(t, phi)
      pos.push(P.x + N.x * n + B.x * b, P.y + N.y * n + B.y * b, P.z + N.z * n + B.z * b)
      uv.push(t, j / radial)
    }
  }
  for (let i = 0; i < rows; i++) {
    const i1 = closed ? (i + 1) % tubular : i + 1
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j
      const b = i1 * (radial + 1) + j
      const c = i1 * (radial + 1) + j + 1
      const d = i * (radial + 1) + j + 1
      idx.push(a, b, d, b, c, d)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  fixSeam(g, tubular, radial)
  return g
}

/** Average normals across the radial seam (j=0 and j=radial share a position). */
function fixSeam(g: THREE.BufferGeometry, tubular: number, radial: number) {
  const n = g.getAttribute('normal') as THREE.BufferAttribute
  const v = new THREE.Vector3()
  for (let i = 0; i <= tubular; i++) {
    const a = i * (radial + 1)
    const b = a + radial
    v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize()
    n.setXYZ(a, v.x, v.y, v.z)
    n.setXYZ(b, v.x, v.y, v.z)
  }
  n.needsUpdate = true
}

/** Crescent outline from two circles: C1 at origin (r1), C2 at (dx,dy) radius r2 removed. */
export function crescentPoints(r1: number, r2: number, dx: number, dy: number, n = 160): V2[] {
  const d = Math.hypot(dx, dy)
  const phi = Math.atan2(dy, dx)
  const alpha = Math.acos(Math.min(1, Math.max(-1, (r1 * r1 + d * d - r2 * r2) / (2 * r1 * d))))
  const beta = Math.acos(Math.min(1, Math.max(-1, (r2 * r2 + d * d - r1 * r1) / (2 * r2 * d))))
  const out: V2[] = []
  for (let i = 0; i <= n; i++) {
    const a = phi + alpha + (2 * Math.PI - 2 * alpha) * (i / n)
    out.push(new THREE.Vector2(Math.cos(a) * r1, Math.sin(a) * r1))
  }
  const inner: V2[] = []
  const back = phi + Math.PI
  for (let i = 1; i < n; i++) {
    const a = back - beta + 2 * beta * (i / n)
    inner.push(new THREE.Vector2(dx + Math.cos(a) * r2, dy + Math.sin(a) * r2))
  }
  const end = out[out.length - 1]
  if (inner[0].distanceTo(end) > inner[inner.length - 1].distanceTo(end)) inner.reverse()
  return out.concat(inner)
}

/** Bend a geometry around the Y axis (z -= k x²), transforming normals correctly. */
export function bendGeometry(g: THREE.BufferGeometry, k: number) {
  const p = g.getAttribute('position') as THREE.BufferAttribute
  const n = g.getAttribute('normal') as THREE.BufferAttribute
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    p.setZ(i, p.getZ(i) - k * x * x)
    v.set(n.getX(i) + 2 * k * x * n.getZ(i), n.getY(i), n.getZ(i)).normalize()
    n.setXYZ(i, v.x, v.y, v.z)
  }
  p.needsUpdate = true
  n.needsUpdate = true
}

/** Teardrop lathe profile (pointed top, full round bottom), traced bottom → top. */
export function teardropPoints(height: number, width: number, n = 72): V2[] {
  const pts: V2[] = []
  for (let i = 0; i <= n; i++) {
    const t = Math.PI * (1 - i / n)
    const x = width * Math.sin(t) * Math.pow(Math.sin(t / 2), 1.6)
    const y = (Math.cos(t) * height) / 2
    pts.push(new THREE.Vector2(Math.max(x, 0.0001), y))
  }
  pts[0].x = 0.0001
  pts[pts.length - 1].x = 0.0001
  return pts
}
