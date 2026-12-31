// Forest sounds made in the browser with Web Audio: wind, water and birds. No
// audio files. Nothing starts until the person asks.

export const VOLUME_KEY = 'therascape-volume'
/** How loud the sounds are while a reply is read. While the mic records they are silent. */
export const UNDER_SPEECH = 0.12

export type SoundState = { playing: boolean; volume: number; unsupported: boolean }
export type Sounds = ReturnType<typeof createSounds>

/** Noise to loop: `colour` 0 is a hiss, closer to 1 a deeper rumble. */
function noise(context: AudioContext, colour: number) {
  const buffer = context.createBuffer(1, context.sampleRate * 4, context.sampleRate)
  const data = buffer.getChannelData(0)
  let last = 0
  for (let i = 0; i < data.length; i++) {
    last = last * colour + (Math.random() * 2 - 1) * (1 - colour)
    data[i] = last
  }
  const source = context.createBufferSource()
  source.buffer = buffer
  source.loop = true
  return source
}

/** A slow wave that pushes a setting up and down. */
function sway(context: AudioContext, target: AudioParam, hertz: number, depth: number) {
  const wave = context.createOscillator()
  const amount = context.createGain()
  wave.frequency.value = hertz
  amount.gain.value = depth
  wave.connect(amount).connect(target)
  wave.start()
}

function stream(context: AudioContext, out: AudioNode, colour: number, type: BiquadFilterType,
  frequency: number, level: number) {
  const source = noise(context, colour)
  const filter = context.createBiquadFilter()
  const gain = context.createGain()
  filter.type = type
  filter.frequency.value = frequency
  gain.gain.value = level
  source.connect(filter).connect(gain).connect(out)
  source.start()
  return { filter, gain }
}

/** One bird: a few short falling or rising whistles. */
function chirp(context: AudioContext, out: AudioNode) {
  const base = 2200 + Math.random() * 1800
  const rise = Math.random() < 0.5 ? 1.35 : 0.75
  const pan = context.createStereoPanner?.()
  if (pan) {
    pan.pan.value = Math.random() * 1.6 - 0.8
    pan.connect(out)
  }
  const notes = 2 + Math.floor(Math.random() * 4)
  for (let i = 0; i < notes; i++) {
    const at = context.currentTime + i * 0.16
    const tone = context.createOscillator()
    const gain = context.createGain()
    tone.frequency.setValueAtTime(base, at)
    tone.frequency.exponentialRampToValueAtTime(base * rise, at + 0.1)
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(0.05, at + 0.02)
    gain.gain.linearRampToValueAtTime(0, at + 0.12)
    tone.connect(gain).connect(pan ?? out)
    tone.start(at)
    tone.stop(at + 0.14)
  }
}

function remembered() {
  try {
    const saved = Number.parseFloat(localStorage.getItem(VOLUME_KEY) ?? '')
    return saved >= 0 && saved <= 1 ? saved : 0.5
  } catch {
    return 0.5
  }
}

export function createSounds() {
  let state: SoundState = { playing: false, volume: remembered(), unsupported: false }
  let context: AudioContext | null = null
  let master: GainNode | null = null
  let birds: ReturnType<typeof setTimeout> | undefined
  let room = 1 // made smaller while there is speech
  const listeners = new Set<() => void>()
  function set(change: Partial<SoundState>) {
    state = { ...state, ...change }
    listeners.forEach((listener) => listener())
  }

  /** Move to the volume wanted now, quickly enough that a recording hears none of it. */
  function level(seconds: number) {
    master?.gain.setTargetAtTime(state.volume * room, context!.currentTime, seconds)
  }

  function start() {
    if (!window.AudioContext) return set({ unsupported: true })
    const audio = new window.AudioContext()
    context = audio
    master = audio.createGain()
    master.gain.value = 0
    master.connect(audio.destination)

    const wind = stream(audio, master, 0.98, 'lowpass', 500, 1.6)
    sway(audio, wind.gain.gain, 0.07, 0.9)
    sway(audio, wind.filter.frequency, 0.05, 200)
    const water = stream(audio, master, 0.2, 'bandpass', 1400, 0.09)
    sway(audio, water.filter.frequency, 0.9, 350)
    sway(audio, water.gain.gain, 2.3, 0.025)

    const sing = () => {
      birds = setTimeout(() => {
        if (room === 1) chirp(audio, master!)
        sing()
      }, 1500 + Math.random() * 5000)
    }
    sing()
    audio.resume?.()
    level(0.4)
    set({ playing: true })
  }

  function stop() {
    clearTimeout(birds)
    context?.close()
    context = master = null
    set({ playing: false })
  }

  return {
    get: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    toggle: () => (state.playing ? stop() : start()),
    stop,

    setVolume(volume: number) {
      set({ volume })
      level(0.05)
      try {
        localStorage.setItem(VOLUME_KEY, String(volume))
      } catch {
        // remembered for this visit only
      }
    },

    /** 1 normally, less under speech, 0 while the microphone listens. */
    makeRoom(share: number) {
      if (share === room) return
      // Down at once; back gently
      const seconds = share < room ? 0.02 : 0.5
      room = share
      level(seconds)
    },
  }
}
