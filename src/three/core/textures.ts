// Seeded procedural surface maps (normal + oxidised-groove albedo + roughness), baked once per product.
import * as THREE from 'three'
import { mulberry32, smoothstep, valueNoise } from './rand'

export type Engraving = 'horizon' | 'hammered' | 'stars' | 'lines' | 'none'

export interface SurfaceMaps {
  normalMap: THREE.DataTexture
  map: THREE.DataTexture
  roughnessMap: THREE.DataTexture
}

interface BakeOpts {
  engraving: Engraving
  seed: number
  /** world length along u (circumference) and v (profile perimeter) */
  lenU: number
  lenV: number
  /** outer-ness per v (0..1), sampled evenly */
  outer?: Float32Array
  /** v of the ridge (horizon line) */
  ridgeV?: number
  W?: number
  H?: number
}

function makeTex(data: Uint8Array, W: number, H: number, srgb = false) {
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.UnsignedByteType)
  t.wrapS = THREE.RepeatWrapping
  t.wrapT = THREE.ClampToEdgeWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 8
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.needsUpdate = true
  return t
}

/**
 * Bakes a height field in world units over (u, v) ∈ [0,1)² → derives tangent-space normals by finite differences.
 * Grooves (negative height) get darker albedo (oxidised fill) and higher roughness, exactly like hand-engraved silver.
 */
export function bakeSurface(o: BakeOpts): SurfaceMaps {
  const W = o.W ?? 1024
  const H = o.H ?? 256
  const rnd = mulberry32(o.seed)
  const height = new Float32Array(W * H)
  const groove = new Float32Array(W * H) // 0..1 how much oxidised fill
  const outerAt = (v: number) => {
    if (!o.outer) return 1
    const f = v * o.outer.length
    const i = Math.min(o.outer.length - 1, Math.floor(f))
    const j = Math.min(o.outer.length - 1, i + 1)
    return o.outer[i] + (o.outer[j] - o.outer[i]) * (f - i)
  }
  const dx = o.lenU / W
  const dy = o.lenV / H
  const outerRow = new Float32Array(H)
  for (let y = 0; y < H; y++) outerRow[y] = outerAt((y + 0.5) / H)

  // handmade undulation — the whole surface is never perfectly true
  const periodU = Math.max(2, Math.round(o.lenU / 0.35))
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const X = (x / W) * periodU
      const Y = ((y / H) * o.lenV) / 0.35
      height[y * W + x] = (valueNoise(X, Y, periodU, o.seed) - 0.5) * 0.0025
    }
  }

  const addAt = (x: number, y: number, h: number, g: number) => {
    const xi = ((x % W) + W) % W
    if (y < 0 || y >= H) return
    const k = y * W + xi
    height[k] += h
    groove[k] = Math.max(groove[k], g)
  }

  if (o.engraving === 'horizon') {
    const vR = o.ridgeV ?? 0.25
    const yR = vR * o.lenV
    const w = 0.013
    for (let y = 0; y < H; y++) {
      const Y = (y + 0.5) * dy
      for (let x = 0; x < W; x++) {
        const X = x * dx
        const c = yR + 0.0035 * Math.sin((X / o.lenU) * Math.PI * 2 * 3 + o.seed) + 0.085
        const d = (Y - c) / w
        const g = Math.exp(-d * d * 1.4)
        if (g > 0.003) addAt(x, y, -0.009 * g, Math.min(1, g * 1.3))
      }
    }
  } else if (o.engraving === 'hammered') {
    const cell = 0.085
    const nu = Math.max(3, Math.round(o.lenU / cell))
    const nv = Math.max(2, Math.ceil(o.lenV / cell) + 1)
    const cu = o.lenU / nu
    const pts: { x: number; y: number; sx: number; sy: number; d: number }[] = []
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = rnd() * Math.PI * 2
        const m = 0.22 + rnd() * 0.3
        pts.push({ x: (i + 0.15 + rnd() * 0.7) * cu, y: (j + 0.15 + rnd() * 0.7) * cell - cell * 0.5, sx: Math.cos(a) * m, sy: Math.sin(a) * m, d: rnd() })
      }
    for (let y = 0; y < H; y++) {
      const ow = outerRow[y]
      if (ow < 0.02) continue
      const Y = (y + 0.5) * dy
      const jv = Math.floor((Y + cell * 0.5) / cell)
      for (let x = 0; x < W; x++) {
        const X = (x + 0.5) * dx
        const iu = Math.floor(X / cu)
        let best = Infinity
        let second = Infinity
        let bp = pts[0]
        let bx = 0
        for (let dj = -1; dj <= 1; dj++) {
          const jj = jv + dj
          if (jj < 0 || jj >= nv) continue
          for (let di = -1; di <= 1; di++) {
            const ii = iu + di
            const wrap = ii < 0 ? -o.lenU : ii >= nu ? o.lenU : 0
            const p = pts[jj * nu + ((ii % nu) + nu) % nu]
            const px = p.x + wrap
            const dd = (X - px) ** 2 + (Y - p.y) ** 2
            if (dd < best) {
              second = best
              best = dd
              bp = p
              bx = px
            } else if (dd < second) second = dd
          }
        }
        // planar facet (dish) + slightly darker crease at borders
        const local = bp.sx * (X - bx) + bp.sy * (Y - bp.y) - 0.6 * ((X - bx) ** 2 + (Y - bp.y) ** 2) / cell
        const edge = 1 - smoothstep(0, 0.012, Math.sqrt(second) - Math.sqrt(best))
        const k = y * W + x
        height[k] += ow * (local * 0.9 - 0.0015 * bp.d)
        groove[k] = Math.max(groove[k], ow * edge * 0.35)
      }
    }
  } else if (o.engraving === 'stars') {
    // punched stars + dots on the outer dome
    const rows: number[] = []
    for (let y = 0; y < H; y++) if (outerRow[y] > 0.75) rows.push(y)
    const yMin = rows[0] ?? 0
    const yMax = rows[rows.length - 1] ?? H - 1
    const stamp = (cx: number, cy: number, size: number, points: number, depth: number) => {
      const rx = Math.ceil(size / dx) + 2
      const ry = Math.ceil(size / dy) + 2
      const x0 = Math.round(cx / dx)
      const y0 = Math.round(cy / dy)
      const rot = rnd() * Math.PI
      for (let j = -ry; j <= ry; j++)
        for (let i = -rx; i <= rx; i++) {
          const X = i * dx
          const Y = j * dy
          const r = Math.hypot(X, Y)
          const th = Math.atan2(Y, X) + rot
          const lim = points > 0 ? size * (0.38 + 0.62 * Math.pow(Math.abs(Math.cos((points / 2) * th)), 5)) : size
          const s = 1 - smoothstep(lim * 0.7, lim, r)
          if (s > 0) addAt(x0 + i, y0 + j, -depth * s * (1 - (r / lim) * 0.4), s)
        }
    }
    const n = Math.round((o.lenU / 7) * 90)
    for (let k = 0; k < n; k++) {
      const big = rnd() < 0.28
      const cy = (yMin + (yMax - yMin) * (0.1 + 0.8 * rnd())) * dy
      stamp(rnd() * o.lenU, cy, big ? 0.065 + rnd() * 0.03 : 0.026 + rnd() * 0.016, big ? (rnd() < 0.5 ? 4 : 5) : 4, 0.006)
    }
    for (let k = 0; k < n * 2.2; k++) {
      const cy = (yMin + (yMax - yMin) * rnd()) * dy
      stamp(rnd() * o.lenU, cy, 0.006 + rnd() * 0.006, 0, 0.003)
    }
  } else if (o.engraving === 'lines') {
    const spacing = 0.055
    const a = 0.5
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    // integer number of stripes around the ring so the pattern wraps
    const kU = Math.round((o.lenU * ca) / spacing)
    const sp = (o.lenU * ca) / kU
    for (let y = 0; y < H; y++) {
      const ow = outerRow[y]
      if (ow < 0.05) continue
      const Y = (y + 0.5) * dy
      for (let x = 0; x < W; x++) {
        const X = (x + 0.5) * dx
        const s = (X * ca + Y * sa) / sp
        const f = Math.abs(s - Math.round(s)) * sp
        const g = Math.exp(-((f / 0.0055) ** 2)) * ow
        if (g > 0.003) addAt(x, y, -0.004 * g, g)
      }
    }
  }

  // derive maps
  const nData = new Uint8Array(W * H * 4)
  const cData = new Uint8Array(W * H * 4)
  const rData = new Uint8Array(W * H * 4)
  for (let y = 0; y < H; y++) {
    const yu = Math.min(H - 1, y + 1)
    const yd = Math.max(0, y - 1)
    for (let x = 0; x < W; x++) {
      const k = y * W + x
      const hx = (height[y * W + ((x + 1) % W)] - height[y * W + ((x - 1 + W) % W)]) / (2 * dx)
      const hy = (height[yu * W + x] - height[yd * W + x]) / ((yu - yd || 1) * dy)
      let nx = -hx
      let ny = -hy
      let nz = 1
      const l = Math.hypot(nx, ny, nz)
      nx /= l
      ny /= l
      nz /= l
      nData[k * 4] = (nx * 0.5 + 0.5) * 255
      nData[k * 4 + 1] = (ny * 0.5 + 0.5) * 255
      nData[k * 4 + 2] = (nz * 0.5 + 0.5) * 255
      nData[k * 4 + 3] = 255
      const g = groove[k]
      const alb = 255 * (1 - 0.72 * g)
      cData[k * 4] = alb
      cData[k * 4 + 1] = alb
      cData[k * 4 + 2] = alb
      cData[k * 4 + 3] = 255
      const r = 255 * Math.min(1, 0.55 + 0.45 * g * 2.2)
      rData[k * 4] = r
      rData[k * 4 + 1] = r
      rData[k * 4 + 2] = r
      rData[k * 4 + 3] = 255
    }
  }
  return { normalMap: makeTex(nData, W, H), map: makeTex(cData, W, H, true), roughnessMap: makeTex(rData, W, H) }
}

/** Soft radial halo (fake bloom / moon glow). Shared. */
let haloTex: THREE.Texture | null = null
export function getHaloTexture() {
  if (haloTex) return haloTex
  const s = 128
  const c = document.createElement('canvas')
  c.width = c.height = s
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.25, 'rgba(255,255,255,0.35)')
  g.addColorStop(0.6, 'rgba(255,255,255,0.08)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, s, s)
  haloTex = new THREE.CanvasTexture(c)
  haloTex.colorSpace = THREE.SRGBColorSpace
  return haloTex
}

/** "925" hallmark stamp: height-ish canvas → used as normal/bump & albedo on the hallmark plate. */
let hallmark: { map: THREE.Texture; bump: THREE.Texture } | null = null
export function getHallmarkTextures() {
  if (hallmark) return hallmark
  const w = 256
  const h = 128
  const make = (fill: string, bg: string, blur: number) => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const ctx = c.getContext('2d')!
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)
    ctx.filter = blur ? `blur(${blur}px)` : 'none'
    ctx.strokeStyle = fill
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.roundRect(14, 14, w - 28, h - 28, 26)
    ctx.stroke()
    ctx.fillStyle = fill
    ctx.font = '600 76px "Cormorant Garamond", "Times New Roman", serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('925', w / 2, h / 2 + 4)
    return c
  }
  const map = new THREE.CanvasTexture(make('#3a3a42', '#ffffff', 0))
  map.colorSpace = THREE.SRGBColorSpace
  const bump = new THREE.CanvasTexture(make('#000000', '#ffffff', 1.2))
  hallmark = { map, bump }
  return hallmark
}
