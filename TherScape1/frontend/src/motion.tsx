// The pause button for everything that moves. The choice is kept in this
// browser; "reduce motion" on the device stops motion without it.
import { useLayoutEffect, useState } from 'react'
import { PauseIcon, PlayIcon } from './icons'

export const STORAGE_KEY = 'therascape-motion'

// Storage can be blocked, for example in some private windows
function wasPaused() {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'paused'
  } catch {
    return false
  }
}

export function MotionToggle() {
  const [paused, setPaused] = useState(wasPaused)

  // Before the first paint, so a paused visitor never sees it move
  useLayoutEffect(() => {
    document.documentElement.dataset.motion = paused ? 'paused' : 'on'
  }, [paused])

  function toggle() {
    setPaused(!paused)
    try {
      localStorage.setItem(STORAGE_KEY, paused ? 'on' : 'paused')
    } catch {
      // Not remembered, but still paused for this visit
    }
  }

  return (
    <button type="button" className="motion-toggle" onClick={toggle} aria-pressed={paused}
      aria-label="Pause motion" title={paused ? 'Play motion' : 'Pause motion'}>
      {paused ? <PlayIcon /> : <PauseIcon />}
    </button>
  )
}
