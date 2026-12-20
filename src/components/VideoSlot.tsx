// CONTRACT — owner: content agent. Plays src (muted, loop, playsInline, autoplay) if the file exists; otherwise renders fallback.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useAssetExists } from './assets'
import { prefersReducedMotion } from '../lib/device'
import s from './VideoSlot.module.css'

export interface VideoSlotProps {
  src: string
  fallback?: ReactNode
  className?: string
  /** optional: raise the video above the shared WebGL canvas (needed when the fallback is a 3D view that must be covered). */
  above3D?: boolean
  /** optional: poster image shown before the first frame */
  poster?: string
}

export function VideoSlot({ src, fallback, className, above3D, poster }: VideoSlotProps) {
  const exists = useAssetExists(src, 'video')
  const ref = useRef<HTMLVideoElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)
  const [dropFallback, setDropFallback] = useState(false)
  const useVideo = exists === true && !failed

  // play only while on screen
  useEffect(() => {
    const v = ref.current
    const wrap = wrapRef.current
    if (!useVideo || !v || !wrap) return
    const reduced = prefersReducedMotion()
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !reduced) v.play().catch(() => { /* autoplay blocked: fallback stays */ })
        else v.pause()
      },
      { threshold: 0.01 },
    )
    io.observe(wrap)
    if (reduced) {
      // show a still frame instead of motion
      const onData = () => setPlaying(true)
      v.addEventListener('loadeddata', onData, { once: true })
    }
    return () => io.disconnect()
  }, [useVideo])

  // once the video has been visible for a while, unmount the fallback (frees the GPU for 3D fallbacks)
  useEffect(() => {
    if (!playing) return
    const id = window.setTimeout(() => setDropFallback(true), 1400)
    return () => window.clearTimeout(id)
  }, [playing])

  return (
    <div ref={wrapRef} className={`${s.slot} ${className ?? ''}`} data-playing={playing || undefined}>
      {fallback && !dropFallback && <div className={s.fallback}>{fallback}</div>}
      {useVideo && (
        <video
          ref={ref}
          className={`${s.video} ${above3D ? s.above : ''}`}
          src={src}
          poster={poster}
          muted
          loop
          playsInline
          autoPlay={!prefersReducedMotion()}
          preload="metadata"
          aria-hidden="true"
          tabIndex={-1}
          onPlaying={() => setPlaying(true)}
          onError={() => { setFailed(true); setPlaying(false); setDropFallback(false) }}
        />
      )}
    </div>
  )
}
