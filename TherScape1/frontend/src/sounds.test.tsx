// Forest sounds, emoji and the session timer, with stand-ins for audio and speech.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { EMOJI } from './EmojiPicker'
import { UNDER_SPEECH, VOLUME_KEY } from './sounds'

/** Enough of Web Audio: `master` is the level asked of the gain wired to the speakers. */
class FakeAudio {
  static made: FakeAudio[] = []
  sampleRate = 10
  currentTime = 0
  destination = {}
  closed = false
  wanted: number[] = []
  constructor() { FakeAudio.made.push(this) }
  node() {
    const param = () => ({
      value: 0,
      setValueAtTime() {},
      linearRampToValueAtTime() {},
      exponentialRampToValueAtTime() {},
      setTargetAtTime: (_value: number) => {},
    })
    const node = {
      gain: param(), frequency: param(), pan: param(), buffer: null, loop: false, type: '',
      start() {}, stop() {},
      connect: (target: unknown) => {
        if (target === this.destination) node.gain.setTargetAtTime = (value: number) => { this.wanted.push(value) }
        return target
      },
    }
    return node
  }
  createGain() { return this.node() }
  createOscillator() { return this.node() }
  createBiquadFilter() { return this.node() }
  createStereoPanner() { return this.node() }
  createBufferSource() { return this.node() }
  createBuffer(_channels: number, length: number) { return { getChannelData: () => new Float32Array(length) } }
  resume() {}
  close() { this.closed = true }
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
  FakeAudio.made = []
  spoken.length = 0
  vi.stubGlobal('AudioContext', FakeAudio)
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
const level = () => FakeAudio.made.at(-1)!.wanted.at(-1)

describe('forest sounds', () => {
  it('never start by themselves', async () => {
    await open()
    await click('Forest sounds')
    await click('Voice')
    await wait(60_000)

    expect(FakeAudio.made).toHaveLength(0)
  })

  it('play and stop from the button and with Ctrl+M', async () => {
    await open()
    await click('Forest sounds')
    await click('Play sounds')
    expect(level()).toBe(0.5)
    await click('Stop sounds')
    expect(FakeAudio.made[0].closed).toBe(true)

    await ctrlM()
    expect(FakeAudio.made).toHaveLength(2)
    await ctrlM()
    expect(FakeAudio.made[1].closed).toBe(true)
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
    expect(level()).toBeCloseTo(0.5 * UNDER_SPEECH)

    await act(async () => { spoken.forEach((utterance) => utterance.onend!()) })
    expect(level()).toBe(0.5)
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
