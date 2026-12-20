// owner: content agent
import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { useApp } from '../lib/appStore'
import { scrollToId } from '../components/scrollTo'
import { ScrollTrigger } from '../sections/home/gsap'
import { Hero } from '../sections/home/Hero'
import { Manifesto } from '../sections/home/Manifesto'
import { Collection } from '../sections/home/Collection'
import { Craft } from '../sections/home/Craft'
import { Exploded } from '../sections/home/Exploded'
import { MarqueeBand } from '../sections/home/MarqueeBand'
import { Lookbook } from '../sections/home/Lookbook'

export default function Home() {
  const { hash } = useLocation()
  const loaded = useApp((s) => s.loaded)

  // arriving at /#craft or /#lookbook from another page
  useEffect(() => {
    if (!loaded || !hash) return
    const id = hash.slice(1)
    const t = window.setTimeout(() => {
      ScrollTrigger.refresh()
      scrollToId(id)
    }, 700)
    return () => window.clearTimeout(t)
  }, [loaded, hash])

  // fonts change line heights: re-measure every trigger once they are in
  useEffect(() => {
    document.fonts?.ready.then(() => ScrollTrigger.refresh())
  }, [])

  return (
    <>
      <Hero />
      <Manifesto />
      <Collection />
      <Craft />
      <Exploded />
      <MarqueeBand />
      <Lookbook />
    </>
  )
}
