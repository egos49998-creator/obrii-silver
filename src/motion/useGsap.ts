import { useLayoutEffect, type DependencyList, type RefObject } from 'react'
import { gsap } from './gsap'

/**
 * useGSAP-like hook: runs `setup` inside a gsap.context scoped to `scope`, reverts everything
 * (tweens, ScrollTriggers, inline styles) on cleanup. StrictMode double-mount safe.
 * `setup` may return an extra cleanup function.
 */
export function useGsap(
  setup: (ctx: gsap.Context) => void | (() => void),
  deps: DependencyList,
  scope?: RefObject<Element | null>,
) {
  useLayoutEffect(() => {
    let extra: void | (() => void)
    const ctx = gsap.context((self) => {
      extra = setup(self)
    }, scope?.current ?? undefined)
    return () => {
      if (typeof extra === 'function') extra()
      ctx.revert()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}
