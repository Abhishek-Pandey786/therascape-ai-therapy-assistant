// The forest sounds button in the top bar, and Ctrl+M.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { SoundIcon, SoundOffIcon } from './icons'
import { UNDER_SPEECH, type Sounds } from './sounds'
import { useVideoOpen } from './videoOpen'
import type { Voice } from './voice'

const nothing = () => () => {}
const quiet = () => undefined

export function SoundControl({ sounds, voice }: { sounds: Sounds; voice: Voice | null }) {
  const { playing, volume, problem } = useSyncExternalStore(sounds.subscribe, sounds.get)
  const spoken = useSyncExternalStore(voice?.subscribe ?? nothing, voice?.get ?? quiet)
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  const video = useVideoOpen()
  // Out of the way of the microphone and of a video, and under any reply being read
  const room = video || (spoken && spoken.mic !== 'idle') ? 0 : spoken?.reading ? UNDER_SPEECH : 1
  useEffect(() => sounds.makeRoom(room), [sounds, room])

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (!event.ctrlKey || event.key.toLowerCase() !== 'm') return
      event.preventDefault()
      if (!event.repeat) sounds.toggle()
    }
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('keydown', key)
      sounds.stop()
    }
  }, [sounds])

  useEffect(() => {
    if (!open) return
    const outside = (event: Event) => {
      if (!box.current!.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    }
  }, [open])

  return (
    <div className="sounds" ref={box}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return
        setOpen(false)
        box.current!.querySelector('button')!.focus()
      }}>
      <button type="button" className={playing ? 'motion-toggle sounds__on' : 'motion-toggle'}
        aria-expanded={open} aria-label="Forest sounds" title="Forest sounds (Ctrl+M)"
        onClick={() => setOpen(!open)}>
        {playing ? <SoundIcon /> : <SoundOffIcon />}
      </button>
      {open && (
        <div className="sounds__panel" role="group" aria-label="Forest sounds">
          <button type="button" className="button" onClick={sounds.toggle}>
            {playing ? 'Stop sounds' : 'Play sounds'}
          </button>
          <label>
            Volume
            <input type="range" min="0" max="1" step="0.1" value={volume}
              aria-valuetext={`${Math.round(volume * 100)}%`}
              onChange={(event) => sounds.setVolume(Number(event.target.value))} />
          </label>
          <p>{problem || 'Ctrl+M plays or stops them.'}</p>
        </div>
      )}
    </div>
  )
}
