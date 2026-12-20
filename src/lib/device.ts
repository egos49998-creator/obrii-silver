import { useEffect, useState } from 'react'

const mq = (q: string) => (typeof window !== 'undefined' ? window.matchMedia(q) : null)

export const MOBILE_QUERY = '(max-width: 820px)'
export const REDUCED_QUERY = '(prefers-reduced-motion: reduce)'
export const FINE_POINTER_QUERY = '(hover: hover) and (pointer: fine)'

export const isMobile = () => !!mq(MOBILE_QUERY)?.matches
export const prefersReducedMotion = () => !!mq(REDUCED_QUERY)?.matches
export const hasFinePointer = () => !!mq(FINE_POINTER_QUERY)?.matches

let webglCache: boolean | null = null
export function hasWebGL(): boolean {
  if (webglCache !== null) return webglCache
  try {
    const c = document.createElement('canvas')
    webglCache = !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    webglCache = false
  }
  return webglCache
}

function useMedia(query: string) {
  const [match, setMatch] = useState(() => !!mq(query)?.matches)
  useEffect(() => {
    const m = mq(query)
    if (!m) return
    const on = () => setMatch(m.matches)
    on()
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [query])
  return match
}

export const useIsMobile = () => useMedia(MOBILE_QUERY)
export const useReducedMotion = () => useMedia(REDUCED_QUERY)
export const useFinePointer = () => useMedia(FINE_POINTER_QUERY)

/** Device tier for 3D quality decisions. */
export function getQuality(): 'high' | 'low' {
  if (isMobile()) return 'low'
  const cores = navigator.hardwareConcurrency ?? 4
  return cores <= 4 ? 'low' : 'high'
}
