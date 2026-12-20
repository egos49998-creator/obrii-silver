// Shared GSAP setup for the motion layer. Import gsap / ScrollTrigger from here so plugins are registered once.
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { CustomEase } from 'gsap/CustomEase'

gsap.registerPlugin(ScrollTrigger, CustomEase)

/** Mirrors --e-out / --e-in-out / --e-soft from tokens.css. */
export const EASE = {
  out: CustomEase.create('obrii.out', 'M0,0 C0.22,1 0.36,1 1,1'),
  inOut: CustomEase.create('obrii.inOut', 'M0,0 C0.76,0 0.24,1 1,1'),
  soft: CustomEase.create('obrii.soft', 'M0,0 C0.33,1 0.68,1 1,1'),
}

ScrollTrigger.config({ ignoreMobileResize: true })

export { gsap, ScrollTrigger }
