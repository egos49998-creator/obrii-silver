// Tiny local dictionary for 3D UI labels (kept inside src/three to stay in zone).
import type { Localized } from '../../i18n/types'

export const L3 = {
  front: { ua: 'Спереду', en: 'Front' },
  side: { ua: 'Збоку', en: 'Side' },
  top: { ua: 'Згори', en: 'Top' },
  angle: { ua: 'Ракурс', en: 'Viewing angle' },
  dragHint: { ua: 'тягніть, щоб обертати; колесо або щипок — масштаб', en: 'drag to rotate; scroll or pinch to zoom' },
} satisfies Record<string, Localized>
