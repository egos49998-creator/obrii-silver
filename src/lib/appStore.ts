import { create } from 'zustand'

interface AppState {
  /** true once the preloader has finished and the page is revealed. Hero intro waits for this. */
  loaded: boolean
  setLoaded: (v: boolean) => void
  /** ambient sound, off by default, not persisted on purpose */
  sound: boolean
  setSound: (v: boolean) => void
  /** true while a page transition curtain covers the screen */
  transitioning: boolean
  setTransitioning: (v: boolean) => void
}

export const useApp = create<AppState>((set) => ({
  loaded: false,
  setLoaded: (loaded) => set({ loaded }),
  sound: false,
  setSound: (sound) => set({ sound }),
  transitioning: false,
  setTransitioning: (transitioning) => set({ transitioning }),
}))
