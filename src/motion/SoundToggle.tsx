// CONTRACT — owner: animation agent. Quiet ambient sound (generated with WebAudio — no files), off by default.
// Uses useApp().sound. Renders a small toggle button (equalizer bars) — placed in the Header.
import { useEffect } from 'react'
import { useApp } from '../lib/appStore'
import { useT } from '../i18n'
import { setAmbient } from './ambient'
import s from './SoundToggle.module.css'

let engineOn = false

export function SoundToggle({ className, showLabel = false }: { className?: string; showLabel?: boolean }) {
  const { t } = useT()
  const sound = useApp((st) => st.sound)
  const setSound = useApp((st) => st.setSound)

  // keep the engine in sync if the store is changed elsewhere (engine only starts after a user click)
  useEffect(() => {
    if (sound === engineOn) return
    if (!sound) { engineOn = false; setAmbient(false) }
  }, [sound])

  const toggle = () => {
    const next = !sound
    engineOn = next
    setAmbient(next) // inside the click handler: allowed to create / resume the AudioContext
    setSound(next)
  }

  return (
    <button
      type="button"
      className={[s.root, className].filter(Boolean).join(' ')}
      aria-pressed={sound}
      aria-label={t('common.sound.label')}
      title={sound ? t('common.sound.on') : t('common.sound.off')}
      data-on={sound ? '1' : '0'}
      onClick={toggle}
    >
      <span className={s.bars} aria-hidden="true">
        <i /><i /><i /><i /><i />
      </span>
      {showLabel && <span className={s.label}>{sound ? t('common.sound.on') : t('common.sound.off')}</span>}
    </button>
  )
}
