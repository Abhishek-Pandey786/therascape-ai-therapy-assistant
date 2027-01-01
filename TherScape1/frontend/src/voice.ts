// Voice mode: hold to record, and replies read aloud. Kept beside the chat store,
// so a reply is still read if another screen is open when it arrives.
//
// The rule that matters: once a crisis reply is being read, only the person stops
// it: the Stop reading button, or leaving (logging out or closing the page).
import type { Chat, Item } from './chatStore'
import { rankVoices, sentences, speakable } from './speech'

export const VOICE_KEY = 'therascape-voice'
export const UNSUPPORTED = 'This browser does not support voice chat. Please type, or use Chrome or Edge.'
export const UNSUPPORTED_BRAVE =
  'Voice input does not work in Brave, which does not connect to a speech recognition service. ' +
  'Please type, or use Chrome or Edge.'
export const MIC_BLOCKED =
  'The microphone is blocked. Allow it for this site in your browser settings, or type instead.'
export const NO_MIC = 'No microphone was found. Connect one, or type instead.'
export const NO_SERVICE =
  "The browser's speech service could not be reached. Check your connection, or type instead."
export const NOT_HEARD = "I didn't catch that. Hold the button while you speak."
export const VOICE_FAILED = 'Voice input failed. Please try again, or type instead.'

const ERRORS: Record<string, string> = {
  'not-allowed': MIC_BLOCKED,
  'service-not-allowed': MIC_BLOCKED,
  'audio-capture': NO_MIC,
  network: NO_SERVICE,
  'no-speech': NOT_HEARD,
}

// The parts of the Web Speech API used here; TypeScript has no types for it
type Recognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
type RecognitionClass = new () => Recognition

const recognitionClass = () => {
  const found = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass }
  return found.SpeechRecognition ?? found.webkitSpeechRecognition
}

/** The parts heard, as one message. Android Chrome repeats earlier words in later parts. */
export function transcript(parts: string[]) {
  return parts.map((part) => part.replace(/\s+/g, ' ').trim()).filter(Boolean).reduce((whole, part) => {
    if (part.startsWith(whole)) return part
    return `${whole} ${part}`
  }, '')
}

/** Why voice mode cannot be used here, or '' if it can. */
function unsupported() {
  // Brave has the recognition API, but every attempt ends in a network error
  if ('brave' in navigator) return UNSUPPORTED_BRAVE
  return recognitionClass() && window.speechSynthesis ? '' : UNSUPPORTED
}

export type VoiceState = {
  mode: 'text' | 'voice'
  mic: 'idle' | 'listening' | 'processing'
  reading: boolean // any reply
  readingCrisis: boolean
  error: string
  voices: string[] // most natural first
  chosen: string
}

export type Voice = ReturnType<typeof createVoice>

export function createVoice(chat: Chat) {
  const remembered = () => {
    try {
      return localStorage.getItem(VOICE_KEY) ?? ''
    } catch {
      return ''
    }
  }
  let state: VoiceState = { mode: 'text', mic: 'idle', reading: false, readingCrisis: false, error: '', voices: [], chosen: remembered() }
  const listeners = new Set<() => void>()
  function set(change: Partial<VoiceState>) {
    state = { ...state, ...change }
    listeners.forEach((listener) => listener())
  }

  // Reading aloud. Sentences waiting in the browser's queue are kept here: some
  // browsers drop the events of an utterance nothing refers to
  const queue = new Map<SpeechSynthesisUtterance, boolean>() // true: part of a crisis reply
  let watch: ReturnType<typeof setInterval> | undefined

  function settle() {
    set({ reading: queue.size > 0, readingCrisis: [...queue.values()].includes(true) })
    if (queue.size === 0) {
      clearInterval(watch)
      watch = undefined
    }
  }

  function say(parts: string[], crisis: boolean) {
    const synth = window.speechSynthesis
    if (!synth) return
    const voices = rankVoices(synth.getVoices())
    const voice = voices.find(({ name }) => name === state.chosen) ?? voices[0]
    for (const part of parts) {
      const utterance = new SpeechSynthesisUtterance(part)
      if (voice) {
        utterance.voice = voice
        utterance.lang = voice.lang
      }
      utterance.onend = utterance.onerror = () => {
        queue.delete(utterance)
        settle()
      }
      queue.set(utterance, crisis)
      synth.speak(utterance)
    }
    // In case a browser never says that it has finished
    watch ??= setInterval(() => {
      if (synth.speaking || synth.pending) return
      queue.clear()
      settle()
    }, 1000)
    settle()
  }

  /** Stop ordinary speech. Does nothing while a crisis reply is being read. */
  function hush() {
    if (queue.size === 0 || [...queue.values()].includes(true)) return
    queue.clear()
    window.speechSynthesis.cancel()
    settle()
  }

  /** The person asked for quiet: this stops a crisis reading too. */
  function stop() {
    queue.clear()
    window.speechSynthesis?.cancel()
    settle()
  }

  // Recording
  let recording: Recognition | null = null

  function drop() {
    const current = recording
    recording = null
    if (!current) return
    current.onresult = current.onerror = current.onend = null
    current.abort()
    set({ mic: 'idle' })
  }

  function press() {
    if (state.mode !== 'voice' || state.mic !== 'idle' || state.readingCrisis || chat.get().waiting > 0) return
    const Recognition = recognitionClass()
    if (!Recognition) return
    hush()
    const current = new Recognition()
    let heard = ''
    let failed = false
    current.lang = 'en-US'
    current.continuous = true // the button decides when it ends, not a pause
    current.interimResults = false
    current.onresult = (event) => {
      heard = transcript(Array.from(event.results, (result) => result[0].transcript))
    }
    current.onerror = ({ error }) => {
      if (error === 'aborted') return
      failed = true
      set({ error: ERRORS[error] ?? VOICE_FAILED })
    }
    current.onend = () => {
      recording = null
      set({ mic: 'idle' })
      // Sent like a typed message, so crisis handling is the same
      if (heard) chat.send(heard)
      else if (!failed) set({ error: NOT_HEARD })
    }
    try {
      current.start()
    } catch {
      set({ error: VOICE_FAILED })
      return
    }
    recording = current
    set({ mic: 'listening', error: '' })
  }

  function release() {
    if (!recording || state.mic !== 'listening') return
    set({ mic: 'processing' })
    recording.stop()
  }

  function onReply(item: Item) {
    if (state.error) set({ error: '' }) // what went wrong earlier is past
    if (state.mode !== 'voice') return
    if (item.kind === 'crisis') {
      drop() // the microphone would only hear the reply
      hush()
      say(sentences(item.text), true) // in full, numbers included
    } else {
      say(speakable(item.text), false)
    }
  }

  const loadVoices = () => set({ voices: rankVoices(window.speechSynthesis.getVoices()).map(({ name }) => name) })

  return {
    get: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },

    /** Start listening for replies. Returns what ends the conversation's voice. */
    attach() {
      const stopReplies = chat.onReply(onReply)
      const synth = window.speechSynthesis
      synth?.addEventListener?.('voiceschanged', loadVoices)
      if (synth) loadVoices()
      // Speech would otherwise carry on after the page is left or reloaded
      const leave = () => {
        drop()
        stop()
      }
      window.addEventListener('pagehide', leave)
      return () => {
        stopReplies()
        synth?.removeEventListener?.('voiceschanged', loadVoices)
        window.removeEventListener('pagehide', leave)
        leave()
      }
    },

    setMode(mode: VoiceState['mode']) {
      if (mode === 'voice') {
        const why = unsupported()
        set({ mode: why ? 'text' : 'voice', error: why })
        return
      }
      drop()
      hush() // the speaker is off in text mode
      set({ mode, error: '' })
    },

    choose(chosen: string) {
      try {
        localStorage.setItem(VOICE_KEY, chosen)
      } catch {
        // remembered for this visit only
      }
      set({ chosen })
    },

    press,
    release,
    stop,
  }
}
