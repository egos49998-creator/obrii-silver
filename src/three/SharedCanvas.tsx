// CONTRACT — owner: 3D agent. Mounted ONCE in App. The single <Canvas> (fixed, full-viewport,
// pointer-events:none, z-index var(--z-canvas)) with <View.Port/>. All 3D windows are drei <View>s.
import { View } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useState } from 'react'
import * as THREE from 'three'
import { hasWebGL, isMobile } from '../lib/device'
import { shared } from './core/glints'

/** Clears once per frame (before every View draws) and feeds the global time / pixel-ratio uniforms. */
function FrameDriver() {
  useFrame((state) => {
    shared.uTime.value = state.clock.elapsedTime
    shared.uPixelRatio.value = state.gl.getPixelRatio()
    state.gl.setScissorTest(false)
    state.gl.clear(true, true, false)
  }, 0.5)
  return null
}

/** Stops the render loop while the tab is hidden. */
function VisibilityPause() {
  const setFrameloop = useThree((s) => s.setFrameloop)
  useEffect(() => {
    const on = () => setFrameloop(document.hidden ? 'never' : 'always')
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [setFrameloop])
  return null
}

export function SharedCanvas() {
  const [ok] = useState(() => typeof window !== 'undefined' && hasWebGL())
  const [source, setSource] = useState<HTMLElement | null>(null)
  useEffect(() => setSource(document.getElementById('root')), [])
  if (!ok || !source) return null
  const maxDpr = isMobile() ? 1.5 : 2
  return (
    <Canvas
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 'var(--z-canvas)' }}
      eventSource={source}
      eventPrefix="client"
      dpr={[1, maxDpr]}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', stencil: false }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.05
        gl.outputColorSpace = THREE.SRGBColorSpace
        gl.setClearColor(0x000000, 0)
      }}
      aria-hidden
    >
      <FrameDriver />
      <VisibilityPause />
      <View.Port />
    </Canvas>
  )
}
