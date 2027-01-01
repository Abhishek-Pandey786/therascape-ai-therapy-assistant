// Forest sounds: a recording, looped. The file, public/sounds/forest.mp3, is not
// in the repository; without it the app says so and carries on. Nothing is fetched or started until the
// person asks. It is streamed, never decoded whole, so a long file costs nothing,
// and the end is faded into the start so that the loop cannot be heard.

export const SOUND_URL = `${import.meta.env.BASE_URL}sounds/forest.mp3`
export const VOLUME_KEY = 'therascape-volume'
export const DEFAULT_VOLUME = 0.3
/** The recording is quiet (peaks under a fifth of full scale), so the slider works on it four times louder. */
export const BOOST = 4
/** How loud the sounds are while a reply is read. While the mic records or a video is open they are silent. */
export const UNDER_SPEECH = 0.12
/** Seconds over which the end of the recording gives way to its start. */
export const CROSSFADE = 4

export type SoundState = { playing: boolean; volume: number; problem: string }
export type Sounds = ReturnType<typeof createSounds>

export const UNSUPPORTED = 'This browser cannot play the sounds.'
export const NOT_LOADED = 'The sounds could not be loaded.'
export const NOT_INSTALLED = 'Sound file not installed.'

/** MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED: what a file that is not there gives. */
const NO_SUCH_SOURCE = 4

/** One copy of the recording, with its own level for fading. */
type Track = { audio: HTMLAudioElement; fade: GainNode }

function remembered() {
  try {
    const saved = Number.parseFloat(localStorage.getItem(VOLUME_KEY) ?? '')
    return saved >= 0 && saved <= 1 ? saved : DEFAULT_VOLUME
  } catch {
    return DEFAULT_VOLUME
  }
}

export function createSounds() {
  let state: SoundState = { playing: false, volume: remembered(), problem: '' }
  let context: AudioContext | null = null
  let master: GainNode | null = null
  let tracks: Track[] = []
  let current = 0
  let room = 1 // made smaller while something else needs to be heard
  const listeners = new Set<() => void>()
  function set(change: Partial<SoundState>) {
    state = { ...state, ...change }
    listeners.forEach((listener) => listener())
  }

  /** Move to the volume wanted now, quickly enough that a recording hears none of it. */
  function level(seconds: number) {
    master?.gain.setTargetAtTime(state.volume * BOOST * room, context!.currentTime, seconds)
  }

  function fail(problem: string) {
    stop()
    set({ problem })
  }

  /** A gain rather than `volume`, which some phones do not let a page change. */
  function addTrack(): Track {
    const audio = new Audio()
    audio.preload = 'none'
    audio.src = SOUND_URL
    const fade = context!.createGain()
    context!.createMediaElementSource(audio).connect(fade).connect(master!)
    const track = { audio, fade }
    audio.addEventListener('timeupdate', () => {
      // Near the end: the other copy starts from the top underneath this one
      if (tracks[current] !== track || !(audio.duration - audio.currentTime <= CROSSFADE)) return
      cross()
    })
    // Only if the fade was missed, for example in a sleeping tab
    audio.addEventListener('ended', () => {
      if (tracks[current] === track) cross()
    })
    audio.addEventListener('error', () => {
      if (tracks.includes(track)) fail(audio.error?.code === NO_SUCH_SOURCE ? NOT_INSTALLED : NOT_LOADED)
    })
    return track
  }

  function play(track: Track) {
    track.audio.play()?.catch((reason: unknown) => {
      // Not when stopping interrupted it
      if (tracks.includes(track)) {
        fail((reason as Error).name === 'NotSupportedError' ? NOT_INSTALLED : NOT_LOADED)
      }
    })
  }

  function cross() {
    const old = tracks[current]
    current = 1 - current
    const next = (tracks[current] ??= addTrack())
    const now = context!.currentTime
    next.audio.currentTime = 0
    // Equal power: a straight-line fade would dip in the middle
    const curve = Float32Array.from({ length: 32 }, (_, i) => Math.sin((i / 31) * (Math.PI / 2)))
    next.fade.gain.cancelScheduledValues(now)
    next.fade.gain.setValueCurveAtTime(curve, now, CROSSFADE)
    old.fade.gain.cancelScheduledValues(now)
    old.fade.gain.setValueCurveAtTime(curve.slice().reverse(), now, CROSSFADE)
    play(next)
  }

  function start() {
    if (!window.AudioContext) return set({ problem: UNSUPPORTED })
    context = new window.AudioContext()
    master = context.createGain()
    master.gain.value = 0
    master.connect(context.destination)
    current = 0
    tracks = [addTrack()]
    context.resume?.()
    level(0.4)
    set({ playing: true, problem: '' })
    play(tracks[0])
  }

  function stop() {
    const old = tracks
    tracks = []
    for (const { audio } of old) {
      audio.pause()
      // Lets go of the download
      audio.removeAttribute('src')
      audio.load()
    }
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

    /** 1 normally, less under speech, 0 while the microphone listens or a video is open. */
    makeRoom(share: number) {
      if (share === room) return
      // Down at once; back gently
      const seconds = share < room ? 0.02 : 0.5
      room = share
      level(seconds)
    },
  }
}
