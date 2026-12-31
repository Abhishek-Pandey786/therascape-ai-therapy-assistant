// The Text/Voice switch, and what takes the message box's place in voice mode.
import { useSyncExternalStore, type KeyboardEvent } from 'react'
import { MicIcon } from './icons'
import type { Voice, VoiceState } from './voice'

export const MIC_NOTE = 'Your browser may send the audio to its own speech service to turn it into text.'

export function ModeSwitch({ voice, mode }: { voice: Voice; mode: VoiceState['mode'] }) {
  return (
    <div className="chat__modes" role="group" aria-label="Chat mode">
      {(['text', 'voice'] as const).map((option) => (
        <button key={option} type="button" aria-pressed={mode === option} onClick={() => voice.setMode(option)}>
          {option === 'text' ? 'Text' : 'Voice'}
        </button>
      ))}
    </div>
  )
}

/** There while a reply is being read. */
export function StopReading({ voice }: { voice: Voice }) {
  const { reading } = useSyncExternalStore(voice.subscribe, voice.get)
  if (!reading) return null
  return (
    <button type="button" className="stop-reading"
      // Leaves a phone keyboard as it is
      onMouseDown={(event) => event.preventDefault()}
      onClick={(event) => {
        // The button is about to go: keyboard users stay in the same area
        if (event.detail === 0) {
          const button = event.currentTarget
          ;(button.closest('.chat')?.querySelector<HTMLElement>('.chat__log') ?? document.querySelector('main'))?.focus()
        }
        voice.stop()
      }}>
      <span aria-hidden="true">■</span> Stop reading
    </button>
  )
}

const isHoldKey = (event: KeyboardEvent) => event.key === ' ' || event.key === 'Enter'

export function VoicePanel({ voice, state, waiting }: { voice: Voice; state: VoiceState; waiting: number }) {
  const { mic, reading, readingCrisis, voices, chosen } = state
  const processing = mic === 'processing' || (mic === 'idle' && waiting > 0)
  const label = mic === 'listening' ? 'Listening… release to send'
    : processing ? 'Processing voice…'
    : 'Hold to record'
  return (
    <div className="voice">
      <div className="voice__row">
        {/* Recording waits for a crisis reading, so Stop reading takes the button's place.
            Not `disabled`, which would throw keyboard focus off the button */}
        {!readingCrisis && <button type="button" className={`voice__mic voice__mic--${mic}`}
          aria-disabled={processing}
          onPointerDown={(event) => {
            if (event.button > 0) return
            voice.press()
            // A finger that drifts off the button is still holding it
            event.currentTarget.setPointerCapture?.(event.pointerId)
          }}
          onPointerUp={voice.release} onPointerCancel={voice.release} onBlur={voice.release}
          onKeyDown={(event) => {
            if (!isHoldKey(event)) return
            event.preventDefault()
            if (!event.repeat) voice.press()
          }}
          onKeyUp={(event) => {
            if (!isHoldKey(event)) return
            event.preventDefault()
            voice.release()
          }}
          // Screen readers can only click: one click starts, the next sends
          onClick={(event) => {
            if (event.detail !== 0) return
            if (mic === 'listening') voice.release()
            else voice.press()
          }}
          // A long press must not open the phone's menu
          onContextMenu={(event) => event.preventDefault()}>
          <MicIcon />
          <span aria-live="polite">{label}</span>
        </button>}
        <StopReading voice={voice} />
        {/* Shown when a crisis reply has pushed the header, and its switch, off a small screen */}
        <button type="button" className="voice__type" onClick={() => voice.setMode('text')}>Type instead</button>
        {voices.length > 0 && (!reading || readingCrisis) && (
          <select className="voice__voices" aria-label="Reading voice"
            value={voices.includes(chosen) ? chosen : voices[0]}
            onChange={(event) => voice.choose(event.target.value)}>
            {voices.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        )}
      </div>
      <p className="voice__note">{MIC_NOTE}</p>
    </div>
  )
}
