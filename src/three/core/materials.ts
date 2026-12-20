// Silver materials. Created once and shared; product-specific variants carry their baked engraving maps.
import * as THREE from 'three'
import type { SurfaceMaps } from './textures'

export const SILVER_COLOR = new THREE.Color('#e3e6ec') // slightly cool sterling
export const OXIDE_COLOR = new THREE.Color('#5a5c63')

export function silverMaterial(maps?: SurfaceMaps, opts: Partial<THREE.MeshPhysicalMaterialParameters> = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color: SILVER_COLOR,
    metalness: 1,
    roughness: 0.14,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.25,
    ...opts,
  })
  if (maps) {
    m.normalMap = maps.normalMap
    m.normalScale.set(1, 1)
    m.map = maps.map
    m.roughnessMap = maps.roughnessMap
    m.roughness = Math.max(0.2, m.roughness) // roughnessMap is multiplied in (base 0.55 on flat areas)
  }
  return m
}

let plain: THREE.MeshPhysicalMaterial | null = null
/** Shared mirror-polished silver (no maps). */
export function getPlainSilver() {
  if (!plain) plain = silverMaterial(undefined, { roughness: 0.12 })
  return plain
}

let satin: THREE.MeshPhysicalMaterial | null = null
export function getSatinSilver() {
  if (!satin) satin = silverMaterial(undefined, { roughness: 0.3, clearcoat: 0.4, clearcoatRoughness: 0.3 })
  return satin
}

let oxide: THREE.MeshPhysicalMaterial | null = null
/** Oxidised silver: dark graphite with a soft sheen. */
export function getOxidised() {
  if (!oxide)
    oxide = silverMaterial(undefined, {
      color: OXIDE_COLOR,
      roughness: 0.42,
      clearcoat: 0.6,
      clearcoatRoughness: 0.25,
      envMapIntensity: 1,
    })
  return oxide
}
