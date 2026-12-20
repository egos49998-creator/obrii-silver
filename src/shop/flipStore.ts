import { create } from 'zustand'

/** Shared-element hand-off: catalog card stores its 3D box rect, the product page FLIPs from it, then clears. */
export interface FlipRect { id: string; x: number; y: number; w: number; h: number; at: number }

interface FlipState {
  rect: FlipRect | null
  set: (id: string, el: Element) => void
  /** Returns the rect for this id if fresh (< 3s); clears it on the next tick (StrictMode re-runs effects synchronously). */
  take: (id: string) => FlipRect | null
}

export const useFlipStore = create<FlipState>((set, get) => ({
  rect: null,
  set: (id, el) => {
    const r = el.getBoundingClientRect()
    set({ rect: { id, x: r.left, y: r.top, w: r.width, h: r.height, at: performance.now() } })
  },
  take: (id) => {
    const r = get().rect
    if (r) window.setTimeout(() => { if (get().rect === r) set({ rect: null }) }, 0)
    if (!r || r.id !== id || performance.now() - r.at > 3000) return null
    return r
  },
}))
