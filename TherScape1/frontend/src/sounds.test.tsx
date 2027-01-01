// Forest sounds, emoji and the session timer, with stand-ins for audio and speech.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { EMOJI } from './EmojiPicker'
import { BOOST, CROSSFADE, DEFAULT_VOLUME, NOT_INSTALLED, NOT_LOADED, SOUND_URL, UNDER_SPEECH, VOLUME_KEY } from './sounds'

/** Enough of Web Audio: `wanted` is the level asked of the gain wired to the speakers. */
class FakeContext {
  static made: FakeContext[] = []
  currentTime = 0
  destination = {}
  closed = false
  wanted: number[] = []
  fades: number[][] = [] // the start and end of each fade
  constructor() { FakeContext.made.push(this) }
  createGain() {
    const gain = {
      value: 0,
      setTargetAtTime: (_value: number) => {},
      cancelScheduledValues() {},
      setValueCurveAtTime: (curve: Float32Array) => { this.fades.push([curve[0], curve.at(-1)!].map(Math.round)) },
    }
    return {
      gain,
      connect: (target: unknown) => {
        if (target === this.destination) gain.setTargetAtTime = (value: number) => { this.wanted.push(value) }
        return target
      },
    }
  }
  createMediaElementSource() { return { connect: (target: unknown) => target } }
  resume() {}
  close() { this.closed = true }
}

/** The <audio> element, which jsdom cannot play. */
class FakePlayer extends EventTarget {
  static made: FakePlayer[] = []
  static refuses = ''
  error: { code: number } | null = null
  src = ''
  preload = 'auto'
  currentTime = 0
  duration = 10_800
  paused = true
  constructor() { super(); FakePlayer.made.push(this) }
  play() {
    this.paused = false
    return FakePlayer.refuses
      ? Promise.reject(Object.assign(new Error('refused'), { name: FakePlayer.refuses }))
      : Promise.resolve()
  }
  pause() { this.paused = true }
  load() {}
  removeAttribute() { this.src = '' }
  /** Play up to `time` and say so. */
  reach(time: number) {
    this.currentTime = time
    this.dispatchEvent(new Event('timeupdate'))
  }
}

const spoken: { onend?: () => void }[] = []
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
  HTMLElement.prototype.setPointerCapture = () => {}
})
beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  FakeContext.made = []
  FakePlayer.made = []
  FakePlayer.refuses = ''
  spoken.length = 0
  vi.stubGlobal('AudioContext', FakeContext)
  vi.stubGlobal('Audio', FakePlayer)
  vi.stubGlobal('speechSynthesis', {
    speaking: true, pending: false, getVoices: () => [], cancel() {},
    speak: (utterance: { onend?: () => void }) => spoken.push(utterance),
  })
  vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(public text: string) {} })
  vi.stubGlobal('webkitSpeechRecognition', class {
    onresult: ((event: object) => void) | null = null
    onend: (() => void) | null = null
    start() {}
    stop() {
      this.onresult?.({ results: [[{ transcript: 'hello' }]] })
      this.onend?.()
    }
    abort() {}
  })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

async function open(reply: object = { success: true, response: 'ok' }) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const json = (body: object) => ({ ok: true, json: async () => body })
    if (url === '/api/session') return json({ mode: 'demo', name: 'Sam' })
    if (url === '/get_conversation_history') return json({ success: true, conversation: [] })
    if (url === '/chat') return json(reply)
    return json({ success: true })
  }))
  render(<MemoryRouter initialEntries={['/chat']}><App /></MemoryRouter>)
  await wait(0)
}

const button = (name: string) => screen.getByRole('button', { name })
const click = (name: string) => act(async () => { fireEvent.click(button(name)) })
const ctrlM = () => act(async () => { fireEvent.keyDown(document, { key: 'm', ctrlKey: true }) })
/** The volume in force, in the slider's own terms. */
const level = () => FakeContext.made.at(-1)!.wanted.at(-1)! / BOOST

describe('forest sounds', () => {
  it('fetch and start nothing by themselves', async () => {
    await open()
    await click('Forest sounds')
    await click('Voice')
    await wait(60_000)

    expect(FakeContext.made).toHaveLength(0)
    expect(FakePlayer.made).toHaveLength(0)
    expect(vi.mocked(fetch).mock.calls.map(([url]) => url)).not.toContain(SOUND_URL)
  })

  it('stream the recording once Play is pressed, and let it go on Stop', async () => {
    await open()
    await ctrlM()
    const [player] = FakePlayer.made
    expect([player.src, player.preload, player.paused]).toEqual([SOUND_URL, 'none', false])

    await ctrlM()

    expect([player.src, player.paused]).toEqual(['', true])
  })

  it('fade the end of the recording into its start, over and over', async () => {
    await open()
    await ctrlM()
    const [first] = FakePlayer.made
    await act(async () => first.reach(10_000))
    expect(FakePlayer.made).toHaveLength(1)

    await act(async () => first.reach(10_800 - CROSSFADE))
    const second = FakePlayer.made[1]
    expect([second.paused, second.currentTime]).toEqual([false, 0])
    expect(FakeContext.made[0].fades).toEqual([[0, 1], [1, 0]]) // one in, one out
    // The one on its way out cannot start another
    await act(async () => first.reach(10_799))
    expect(FakeContext.made[0].fades).toHaveLength(2)

    first.currentTime = 10_800
    await act(async () => second.reach(10_800 - CROSSFADE))

    expect(FakePlayer.made).toHaveLength(2) // the same two take turns
    expect([first.paused, first.currentTime]).toEqual([false, 0])
  })

  const breaks = (code: number) => () => {
    FakePlayer.made[0].error = { code }
    FakePlayer.made[0].dispatchEvent(new Event('error'))
  }

  it.each([
    ['the network fails', '', breaks(2), NOT_LOADED],
    ['the browser refuses', 'NotAllowedError', () => {}, NOT_LOADED],
    ['the file is not there', '', breaks(4), NOT_INSTALLED],
    ['there is nothing to play', 'NotSupportedError', () => {}, NOT_INSTALLED],
  ])('say so, and stay usable, when %s', async (_, refuses, arrange, message) => {
    FakePlayer.refuses = refuses
    await open()
    await click('Forest sounds')
    await click('Play sounds')
    await act(async () => { arrange() })

    expect(screen.getByText(message)).toBeDefined()
    expect(button('Play sounds')).toBeDefined()
    expect(FakeContext.made[0].closed).toBe(true)
    // The rest of the app carries on
    expect(screen.getByLabelText('Your message')).toBeDefined()
  })

  it('go silent while a video is open', async () => {
    await open({ success: true, response: 'ok', videos: [{ id: 'abcdefghijk', title: 'Calm', description: 'd',
      thumbnailUrl: '', duration: 5, primaryMoodCategory: 'calm', therapyTechnique: 'breathing' }] })
    await ctrlM()
    fireEvent.change(screen.getByLabelText('Your message'), { target: { value: 'work' } })
    await click('Send')
    await wait(2500)
    expect(level()).toBe(DEFAULT_VOLUME)

    await act(async () => { fireEvent.click(document.querySelector('.reply--videos .video-card')!) })
    expect(level()).toBe(0)

    await click('Close')
    expect(level()).toBe(DEFAULT_VOLUME)
  })

  it('play and stop from the button and with Ctrl+M', async () => {
    await open()
    await click('Forest sounds')
    await click('Play sounds')
    expect(level()).toBe(DEFAULT_VOLUME)
    await click('Stop sounds')
    expect(FakeContext.made[0].closed).toBe(true)

    await ctrlM()
    expect(FakeContext.made).toHaveLength(2)
    await ctrlM()
    expect(FakeContext.made[1].closed).toBe(true)
  })

  it('remember the volume', async () => {
    await open()
    await click('Forest sounds')
    fireEvent.change(screen.getByRole('slider'), { target: { value: '0.8' } })
    expect(localStorage.getItem(VOLUME_KEY)).toBe('0.8')

    cleanup()
    await open()
    await ctrlM()
    expect(level()).toBe(0.8)
  })

  it('go quiet while the microphone records, and low while a reply is read', async () => {
    await open()
    await ctrlM()
    await click('Voice')
    const mic = () => document.querySelector('.voice__mic')!

    await act(async () => { fireEvent.pointerDown(mic()) })
    expect(level()).toBe(0)
    await act(async () => { fireEvent.pointerUp(mic()) })
    await wait(2500)
    expect(level()).toBeCloseTo(DEFAULT_VOLUME * UNDER_SPEECH)

    await act(async () => { spoken.forEach((utterance) => utterance.onend!()) })
    expect(level()).toBe(DEFAULT_VOLUME)
  })

  it('are quiet at once if started during a reading', async () => {
    await open()
    await click('Voice')
    await act(async () => { fireEvent.pointerDown(document.querySelector('.voice__mic')!) })
    await ctrlM()

    expect(level()).toBe(0)
  })
})

describe('emoji', () => {
  const field = () => screen.getByLabelText<HTMLInputElement>('Your message')

  it('go in where the cursor is, replacing what is selected', async () => {
    await open()
    fireEvent.change(field(), { target: { value: 'I feel today' } })
    field().setSelectionRange(7, 7)

    await click('Add an emoji')
    await click('Sleepy')

    expect(field().value).toBe('I feel 😴today')
    expect(document.activeElement).toBe(field())
    expect(field().selectionStart).toBe(7 + '😴'.length)
    expect(screen.queryByRole('group', { name: 'Emoji' })).toBeNull()

    field().setSelectionRange(0, 6)
    await click('Add an emoji')
    await click('Smiling')
    expect(field().value).toBe('😊 😴today')
  })

  it('work by keyboard: arrows move and Escape goes back', async () => {
    await open()
    const opener = button('Add an emoji')
    await act(async () => { fireEvent.click(opener, { detail: 0 }) })
    const names = () => document.activeElement!.getAttribute('aria-label')

    expect(names()).toBe('Smiling')
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(names()).toBe('Crying')
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    expect(names()).toBe(EMOJI[5][1])
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })

    expect(screen.queryByRole('group', { name: 'Emoji' })).toBeNull()
    expect(document.activeElement).toBe(opener)
  })

  it('close when a crisis reply arrives', async () => {
    await open({ success: true, crisis: true, response: 'helplines' })
    fireEvent.change(field(), { target: { value: 'made-up crisis words' } })
    await click('Send')
    await click('Add an emoji')
    await wait(2500)

    expect(screen.queryByRole('group', { name: 'Emoji' })).toBeNull()
  })
})

describe('the session timer', () => {
  it('counts minutes and seconds from opening the chat, across screens', async () => {
    await open()
    const timer = () => screen.getByRole('timer').textContent
    expect(timer()).toBe('00:00')

    await act(async () => { fireEvent.click(screen.getByRole('link', { name: 'Help' })) })
    await wait(101 * 60_000 + 5000)
    await act(async () => { fireEvent.click(screen.getByRole('link', { name: 'Chat' })) })

    expect(timer()).toBe('101:05')
  })
})
