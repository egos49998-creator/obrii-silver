// Per-View studio: env map (shared PMREM), moon key light, faint candle rim, own default camera.
// Each drei <View> renders a separate portal scene, so every View mounts its own <Stage>.
import { PerspectiveCamera } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useLayoutEffect, type ReactNode, type Ref } from 'react'
import type * as THREE from 'three'
import { CANDLE, KEY_DIR, MOON, getNightEnv } from './env'

export function Stage({
  fov = 30,
  position = [0, 0, 6],
  cameraRef,
  envIntensity = 1,
  children,
}: {
  fov?: number
  position?: [number, number, number]
  cameraRef?: Ref<THREE.PerspectiveCamera>
  envIntensity?: number
  children?: ReactNode
}) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  useLayoutEffect(() => {
    scene.environment = getNightEnv(gl)
    scene.environmentIntensity = envIntensity
    return () => {
      scene.environment = null
    }
  }, [gl, scene, envIntensity])
  const k = KEY_DIR
  return (
    <>
      <PerspectiveCamera ref={cameraRef} makeDefault fov={fov} position={position} near={0.05} far={100} />
      <directionalLight color={MOON} intensity={2.4} position={[k.x * 10, k.y * 10, k.z * 10]} />
      <pointLight color={CANDLE} intensity={5} position={[3.5, -1.2, -3]} />
      {children}
    </>
  )
}
