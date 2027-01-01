// A paced breathing guide: the phase, a countdown and a shape that moves with
// it. With motion paused or reduced, theme.css hides the shape and the words
// and countdown carry on.
import { useEffect, useRef, useState } from 'react'

export const DIZZY_NOTE = 'Stop and breathe normally if you feel dizzy or uncomfortable.'

/** `size` is how full the lungs are, for the circle. */
export type Phase = { label: string; seconds: number; size?: number }

export type Guide = { name: string; shape: 'circle' | 'box'; phases: Phase[]; rounds?: number }

export const FOUR_SEVEN_EIGHT: Guide = {
  name: '4-7-8 breathing',
  shape: 'circle',
  phases: [
    { label: 'Inhale through nose', seconds: 4, size: 1 },
    { label: 'Hold breath', seconds: 7, size: 1 },
    { label: 'Exhale through mouth', seconds: 8, size: 0.45 },
  ],
  rounds: 4, // the instructions say 3-4
}

export const BOX: Guide = {
  name: 'box breathing',
  shape: 'box',
  phases: [
    { label: 'Inhale', seconds: 4 },
    { label: 'Hold', seconds: 4 },
    { label: 'Exhale', seconds: 4 },
    { label: 'Hold', seconds: 4 },
  ],
}

/** Where the dot is heading in each phase: once round the box. */
const CORNERS = [[1, 0], [1, 1], [0, 1], [0, 0]]

/** Where `elapsed` seconds falls, or null once every round is done. */
export function position({ phases, rounds }: Guide, elapsed: number) {
  const length = phases.reduce((total, phase) => total + phase.seconds, 0)
  const round = Math.floor(elapsed / length)
  if (rounds && round >= rounds) return null
  let rest = elapsed % length
  let index = 0
  while (rest >= phases[index].seconds) rest -= phases[index++].seconds
  return { round: round + 1, index, left: phases[index].seconds - rest }
}

export function BreathingGuide({ guide }: { guide: Guide }) {
  const [elapsed, setElapsed] = useState<number | null>(null) // whole seconds; null when stopped
  const [done, setDone] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const running = elapsed !== null

  useEffect(() => {
    if (!running) return
    // Counted from the clock, so a slow or background tab does not drift
    const start = Date.now()
    const timer = setInterval(() => {
      const seconds = Math.floor((Date.now() - start) / 1000)
      if (position(guide, seconds)) return setElapsed(seconds)
      setElapsed(null)
      setDone(true)
    }, 200)
    box.current?.scrollIntoView?.({ block: 'nearest' })
    return () => clearInterval(timer)
  }, [running, guide])

  const now = elapsed === null ? null : position(guide, elapsed)!
  const phase = now && guide.phases[now.index]
  const [x, y] = now ? CORNERS[now.index] : [0, 0]

  return (
    <div className="guide" ref={box}>
      <div className={`guide__shape guide__shape--${guide.shape}`} aria-hidden="true">
        {guide.shape === 'circle' ? (
          <span className="guide__circle"
            style={{ scale: String(phase?.size ?? 0.45), transitionDuration: `${phase?.seconds ?? 0.4}s` }} />
        ) : (
          <span className="guide__dot"
            style={{ left: `${x * 100}%`, top: `${y * 100}%`, transitionDuration: `${phase?.seconds ?? 0.4}s` }} />
        )}
      </div>
      {/* Only the phase is announced; a number every second would drown it */}
      <p className="guide__phase" aria-live="polite">
        {phase ? `${phase.label}, ${phase.seconds} seconds` : done ? 'Finished. Well done.' : 'Press Start when you are ready.'}
      </p>
      {now && (
        <>
          <p className="guide__count" role="timer" aria-label="Seconds left">{now.left}</p>
          <p className="guide__round">Round {now.round}{guide.rounds ? ` of ${guide.rounds}` : ''}</p>
        </>
      )}
      <button type="button" className="button" aria-label={`${running ? 'Stop' : 'Start'} ${guide.name}`}
        onClick={() => {
          setDone(false)
          setElapsed(running ? null : 0)
        }}>
        {running ? 'Stop' : 'Start'}
      </button>
      <p className="guide__note">{DIZZY_NOTE}</p>
    </div>
  )
}
