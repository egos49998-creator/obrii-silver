// Orbit earrings: the sphere glides along its hoop. Finds 'glider' meshes once per clone.
import { useMemo } from 'react'
import type * as THREE from 'three'

export function useGliders(obj: THREE.Object3D) {
  return useMemo(() => {
    const gliders = obj.getObjectsByProperty('name', 'glider')
    if (!gliders.length) return () => {}
    return (time: number, reduced: boolean) => {
      for (const g of gliders) {
        const { R, phase } = g.userData as { R: number; phase: number }
        const a = -Math.PI / 2 + (reduced ? phase * 0.3 : Math.sin(time * 0.7 + phase) * 0.9)
        g.position.set(Math.cos(a) * R, Math.sin(a) * R, 0)
      }
    }
  }, [obj])
}
