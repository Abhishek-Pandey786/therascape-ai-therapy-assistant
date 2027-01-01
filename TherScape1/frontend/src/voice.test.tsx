// Voice mode against stand-ins for Flask and the browser's speech.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { HELPLINE_NOTE } from './api'
import { App } from './App'
import { CHECK_INS } from './chatStore'
import {
  MIC_BLOCKED, NOT_HEARD, NO_SERVICE, UNSUPPORTED, UNSUPPORTED_BRAVE, VOICE_KEY,
} from './voice'
import { MIC_NOTE } from './VoiceControls'

type Utterance = { text: string; voice?: { name: string }; onend?: () => void }

/** Speech synthesis that queues like a browser's; `finish` ends what is being said. */
function fakeSynth() {
  const queue: Utterance[] = []
  const synth = {
    said: [] as Utterance[],
    cancelled: 0,
    get speaking() { return queue.length > 0 },
    get pending() { return queue.length > 1 },
    getVoices: () => [
      { name: 'Microsoft David', lang: 'en-US' },
      { name: 'Google UK English Female', lang: 'en-GB' },
    ],
    speak(utterance: Utterance) { queue.push(utterance); synth.said.push(utterance) },
    cancel() { synth.cancelled += 1; queue.length = 0 },
    finish() { while (queue.length) queue.shift()!.onend?.() },
    addEventListener() {},
    removeEventListener() {},
  }
  return synth
}

class FakeRecognition {
  static last: FakeRecognition
  static started = 0
  lang = ''
  continuous = false
  interimResults = true
  onresult: ((event: object) => void) | null = null
  onerror: ((event: { error: string }) => void) | null = null
  onend: (() => void) | null = null
  stopped = false
  aborted = false
  constructor() { FakeRecognition.last = this }
  start() { FakeRecognition.started += 1 }
  stop() { this.stopped = true }
  abort() { this.aborted = true }
  hear(...parts: string[]) { this.onresult?.({ results: parts.map((transcript) => [{ transcript }]) }) }
}

let synth: ReturnType<typeof fakeSynth>
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
  HTMLElement.prototype.setPointerCapture = () => {} // jsdom has no live pointers
})
beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  synth = fakeSynth()
  FakeRecognition.started = 0
  vi.stubGlobal('speechSynthesis', synth)
  vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(public text: string) {} })
  vi.stubGlobal('webkitSpeechRecognition', FakeRecognition)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  delete (navigator as { brave?: object }).brave
})

const CRISIS = 'You are not alone.\n\nTele-MANAS: 14416 or 1-800-891-4416\nEmergency: 112'
const CRISIS_READ = ['You are not alone.', 'Tele-MANAS: 14416 or 1-800-891-4416', 'Emergency: 112']

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

async function open(reply: (message: string) => object = () => ({ success: true, response: 'That sounds hard.' })) {
  const posted: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, options?: { body?: string }) => {
    const json = (body: object) => ({ ok: true, json: async () => body })
    if (url === '/api/session') return json({ mode: 'demo', name: 'Sam' })
    if (url === '/get_conversation_history') {
      return json({ success: true, conversation: [{ sender: 'bot', content: 'saved reply' }] })
    }
    if (url === '/chat') {
      const { message } = JSON.parse(options!.body!)
      posted.push(message)
      return json(reply(message))
    }
    return json({ success: true })
  }))
  render(<MemoryRouter initialEntries={['/chat']}><App /></MemoryRouter>)
  await wait(0)
  return posted
}

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const mic = () => document.querySelector<HTMLButtonElement>('.voice__mic')!
const click = (name: string) => act(() => { fireEvent.click(button(name)) })
const said = () => synth.said.map((utterance) => utterance.text)

/** Hold, say something, let go, and wait for the reply. */
async function speak(words: string) {
  fireEvent.pointerDown(mic())
  act(() => FakeRecognition.last.hear(words))
  fireEvent.pointerUp(mic())
  act(() => FakeRecognition.last.onend!())
  await wait(2500)
}
async function type(message: string) {
  fireEvent.change(screen.getByLabelText('Your message'), { target: { value: message } })
  fireEvent.click(button('Send'))
  await wait(2500)
}

describe('switching', () => {
  it('starts in text mode and reads nothing', async () => {
    await open()
    await type('hello')

    expect(button('Text').getAttribute('aria-pressed')).toBe('true')
    expect(said()).toEqual([])
  })

  it('puts the record button in place of the message box, with the privacy note', async () => {
    await open()
    await click('Voice')

    expect(screen.queryByLabelText('Your message')).toBeNull()
    expect(mic().textContent).toBe('Hold to record')
    expect(screen.getByText(MIC_NOTE)).toBeDefined()
    expect(screen.queryByRole('link', { name: 'Voice: current chat' })).toBeNull()

    await click('Text')
    expect(screen.getByLabelText('Your message')).toBeDefined()
  })

  it.each([
    ['a browser without recognition', () => vi.stubGlobal('webkitSpeechRecognition', undefined), UNSUPPORTED],
    ['Brave', () => Object.defineProperty(navigator, 'brave', { value: {}, configurable: true }), UNSUPPORTED_BRAVE],
  ])('stays in text mode in %s, with the helplines', async (_, arrange, message) => {
    arrange()
    await open()
    await click('Voice')

    const alert = screen.getByRole('alert')
    expect(alert.textContent).toBe(message + HELPLINE_NOTE)
    expect(screen.getByLabelText('Your message')).toBeDefined()
  })
})

describe('recording', () => {
  it.each([
    ['mouse or touch', () => fireEvent.pointerDown(mic()), () => fireEvent.pointerUp(mic())],
    ['the space bar', () => fireEvent.keyDown(mic(), { key: ' ' }), () => fireEvent.keyUp(mic(), { key: ' ' })],
    ['Enter', () => fireEvent.keyDown(mic(), { key: 'Enter' }), () => fireEvent.keyUp(mic(), { key: 'Enter' })],
    ['a screen reader click', () => fireEvent.click(mic()), () => fireEvent.click(mic())],
  ])('listens while held by %s, then sends', async (_, down, up) => {
    const posted = await open()
    await click('Voice')

    down()
    expect(mic().textContent).toBe('Listening… release to send')
    act(() => FakeRecognition.last.hear('I had', 'a long day'))
    up()
    expect(FakeRecognition.last.stopped).toBe(true)
    expect(mic().textContent).toBe('Processing voice…')
    act(() => FakeRecognition.last.onend!())
    expect(mic().textContent).toBe('Processing voice…')
    await wait(2500)

    expect(posted).toEqual(['I had a long day'])
    expect(mic().textContent).toBe('Hold to record')
  })

  it('starts once however long a key repeats', async () => {
    await open()
    await click('Voice')

    fireEvent.keyDown(mic(), { key: ' ' })
    fireEvent.keyDown(mic(), { key: ' ', repeat: true })

    expect(FakeRecognition.started).toBe(1)
  })

  it.each([
    ['not-allowed', MIC_BLOCKED],
    ['network', NO_SERVICE],
    ['no-speech', NOT_HEARD],
  ])('explains %s, with the helplines', async (error, message) => {
    const posted = await open()
    await click('Voice')

    fireEvent.pointerDown(mic())
    act(() => {
      FakeRecognition.last.onerror!({ error })
      FakeRecognition.last.onend!()
    })

    expect(screen.getByRole('alert').textContent).toBe(message + HELPLINE_NOTE)
    expect(mic().textContent).toBe('Hold to record')
    expect(posted).toEqual([])
  })

  it('shows what went wrong in the conversation, until the next reply', async () => {
    await open()
    await click('Voice')
    fireEvent.pointerDown(mic())
    act(() => {
      FakeRecognition.last.onerror!({ error: 'not-allowed' })
      FakeRecognition.last.onend!()
    })
    expect(screen.getByRole('log').contains(screen.getByRole('alert'))).toBe(true)

    await click('Text')
    await click('Voice')
    fireEvent.pointerDown(mic())
    act(() => {
      FakeRecognition.last.onerror!({ error: 'network' })
      FakeRecognition.last.onend!()
    })
    await click('Text')
    await type('typing instead')

    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('says so when nothing was heard', async () => {
    await open()
    await click('Voice')
    fireEvent.pointerDown(mic())
    fireEvent.pointerUp(mic())
    act(() => FakeRecognition.last.onend!())

    expect(screen.getByRole('alert').textContent).toContain(NOT_HEARD)
  })

  it('is thrown away when switching to text', async () => {
    const posted = await open()
    await click('Voice')
    fireEvent.pointerDown(mic())
    await click('Text')

    expect(FakeRecognition.last.aborted).toBe(true)
    await wait(2500)
    expect(posted).toEqual([])
  })
})

describe('reading aloud', () => {
  it('reads a reply without links, numbers or the helpline line, and not the history', async () => {
    await open(() => ({
      success: true,
      response: `Rest a little. Call 14416. See https://example.org now. ${HELPLINE_NOTE}`,
    }))
    await click('Voice')
    await speak('hi')

    expect(said()).toEqual(['Rest a little.'])
  })

  it('keeps the video cards of a spoken reply', async () => {
    await open(() => ({
      success: true, response: 'Try this.', videos: [{ id: 'abcdefghijk', title: 'Calm', description: 'd', thumbnailUrl: '', duration: 5,
        primaryMoodCategory: 'calm', therapyTechnique: 'breathing' }],
    }))
    await click('Voice')
    await speak('work')

    expect(document.querySelectorAll('.reply--videos .video-card')).toHaveLength(1)
  })

  it('does not read a check-in', async () => {
    await open()
    await click('Voice')
    for (let i = 0; i < 6; i++) await speak('hi')

    expect(screen.getByRole('log').textContent).toMatch(new RegExp(CHECK_INS.map((c) => c.slice(0, 20)).join('|')))
    expect(said()).toEqual(Array(6).fill('That sounds hard.'))
  })

  it('can be stopped while an ordinary reply is read', async () => {
    await open()
    await click('Voice')
    expect(screen.queryByRole('button', { name: 'Stop reading' })).toBeNull()
    await speak('hi')
    expect(mic()).not.toBeNull()

    await click('Stop reading')

    expect(synth.speaking).toBe(false)
    expect(screen.getByLabelText('Reading voice')).toBeDefined()
  })

  it('stops an ordinary reply to record, or on switching to text', async () => {
    await open()
    await click('Voice')
    await speak('hi')

    fireEvent.pointerDown(mic())
    expect(synth.speaking).toBe(false)
    fireEvent.pointerUp(mic())
    act(() => FakeRecognition.last.onend!())

    synth.speak({ text: 'still going' })
    await speak('again')
    await click('Text')
    expect(synth.speaking).toBe(false)
  })

  it('uses the most natural voice, and remembers another choice', async () => {
    await open()
    await click('Voice')
    const picker = screen.getByLabelText<HTMLSelectElement>('Reading voice')
    expect(picker.value).toBe('Google UK English Female')

    fireEvent.change(picker, { target: { value: 'Microsoft David' } })
    await speak('hi')
    expect(synth.said.at(-1)!.voice!.name).toBe('Microsoft David')
    expect(localStorage.getItem(VOICE_KEY)).toBe('Microsoft David')

    cleanup()
    await open()
    await click('Voice')
    expect(screen.getByLabelText<HTMLSelectElement>('Reading voice').value).toBe('Microsoft David')
  })
})

describe('a crisis reply', () => {
  const answers = (message: string) =>
    message === 'crisis'
      ? { success: true, crisis: true, response: CRISIS }
      : { success: true, response: `Ordinary reply. ${HELPLINE_NOTE}` }

  async function crisis() {
    const posted = await open(answers)
    await click('Voice')
    await speak('crisis')
    return posted
  }

  it('is read in full, numbers included', async () => {
    await crisis()

    expect(said()).toEqual(CRISIS_READ)
    expect(mic()).toBeNull() // recording waits; Stop reading is in its place
    expect(button('Stop reading')).toBeDefined()
  })

  const calls = () => [...document.querySelectorAll('.crisis__calls a')].map((a) => a.getAttribute('href'))

  it('is stopped by the Stop reading button, leaving the text and call buttons', async () => {
    await crisis()
    await click('Stop reading')

    expect(synth.speaking).toBe(false)
    expect(screen.queryByRole('button', { name: 'Stop reading' })).toBeNull()
    expect(mic().textContent).toBe('Hold to record')
    expect(document.querySelector('.crisis__text')!.textContent).toContain('Emergency: 112')
    expect(calls()).toEqual(['tel:14416', 'tel:18008914416', 'tel:112'])
  })

  it('can be stopped from the message box and from other screens', async () => {
    await crisis()
    await click('Text')
    expect(button('Stop reading').closest('.composer')).not.toBeNull()

    act(() => { fireEvent.click(screen.getByRole('link', { name: 'Help' })) })
    expect(synth.speaking).toBe(true)
    await click('Stop reading')

    expect(synth.speaking).toBe(false)
  })

  it('is not cut off by the record button, the mode switch or another screen', async () => {
    await crisis()

    await click('Text')
    await click('Voice')
    await click('Text')
    act(() => { fireEvent.click(screen.getByRole('link', { name: 'Help' })) })

    expect(synth.speaking).toBe(true)
    expect(synth.cancelled).toBe(0)
  })

  it('is not cut off by a later reply, which waits its turn', async () => {
    await crisis()
    await click('Text')
    await click('Voice')
    await click('Text')
    await type('next')
    await click('Voice')

    expect(synth.cancelled).toBe(0)
    expect(said()).toEqual(CRISIS_READ)
  })

  it('cuts off an ordinary reply and a recording in progress', async () => {
    const posted = await open(answers)
    await click('Voice')
    await speak('hello')
    fireEvent.pointerDown(mic())
    fireEvent.pointerUp(mic())
    act(() => {
      FakeRecognition.last.hear('crisis')
      FakeRecognition.last.onend!()
    })
    synth.speak({ text: 'still going' })
    await wait(2500)

    expect(posted).toEqual(['hello', 'crisis'])
    expect(synth.cancelled).toBeGreaterThan(0)
  })

  it('gives the record button back once it has been read', async () => {
    await crisis()
    act(() => synth.finish())

    expect(mic().textContent).toBe('Hold to record')
  })

  it('gives the record button back even if the browser never says it finished', async () => {
    await crisis()
    synth.cancel()
    await wait(1100)

    expect(mic().textContent).toBe('Hold to record')
  })
})
