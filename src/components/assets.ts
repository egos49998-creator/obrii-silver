// owner: content agent. Client-asset detection without console 404 spam.
// A HEAD request is used; SPA rewrites answer 200 text/html for missing files, so the content-type must match.
import { useEffect, useState } from 'react'

type Kind = 'image' | 'video'
const cache = new Map<string, Promise<boolean>>()

export function checkAsset(src: string, kind: Kind): Promise<boolean> {
  const key = `${kind}:${src}`
  let p = cache.get(key)
  if (!p) {
    // static demo build ships no client media: skip the probe, show the designed placeholders
    if (import.meta.env.VITE_STATIC_DEMO === '1') return Promise.resolve(false)
    p = fetch(src, { method: 'HEAD' })
      .then((r) => r.ok && (r.headers.get('content-type') ?? '').toLowerCase().startsWith(`${kind}/`))
      .catch(() => false)
    cache.set(key, p)
  }
  return p
}

/** null while checking, then true/false. */
export function useAssetExists(src: string | undefined, kind: Kind): boolean | null {
  const [state, setState] = useState<{ src?: string; ok: boolean | null }>({ src, ok: null })
  useEffect(() => {
    let alive = true
    if (!src) { setState({ src, ok: false }); return }
    checkAsset(src, kind).then((ok) => { if (alive) setState({ src, ok }) })
    return () => { alive = false }
  }, [src, kind])
  return state.src === src ? state.ok : null
}
