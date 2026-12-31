// The chat screen against a stand-in Flask. The first four describe the same
// things as tests/test_chat_page.py does for the old page's script.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { HELPLINE_NOTE } from './api'
import { App } from './App'
import { CHAT_DISCLAIMER } from './Chat'
import {
  BUSY_STATUS, CHECK_INS, greeting, NOT_CLEARED, NOT_PROCESSED, NOT_REACHED, READY_STATUS, VIDEOS_NOTE,
} from './chatStore'
import type { Session } from './session'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
})
beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const SAM: Session = { mode: 'user', name: 'Sam' }
const GUEST: Session = { mode: 'demo', name: 'Sam' }
type Saved = { sender: 'user' | 'bot'; content: string; crisis?: boolean; emotion?: string }
type Reply = object | 'offline'

/** `reply` answers POST /chat; `saved` is the conversation Flask holds. */
type Options = { session?: Session; saved?: Saved[]; reply?: (message: string) => Reply; previous?: boolean; clears?: boolean }
async function open({ session = GUEST, saved = [], reply = () => ({ success: true, response: 'ok' }),
  previous = saved.length > 0, clears = true }: Options = {}) {
  const calls: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, options?: { body?: string }) => {
    calls.push(url)
    const json = (body: object) => ({ ok: true, json: async () => body })
    if (url === '/api/session') return json(session)
    if (url === '/check_previous_conversation') return json({ success: true, has_previous_conversation: previous })
    if (url === '/get_conversation_history') return json({ success: true, conversation: saved })
    if (url === '/clear_conversation') return json({ success: clears })
    if (url === '/chat') {
      const answer = reply(JSON.parse(options!.body!).message)
      if (answer === 'offline') throw new Error('offline')
      return json(answer)
    }
    return json({ success: true })
  }))
  render(
    <MemoryRouter initialEntries={['/chat']}>
      <App />
    </MemoryRouter>,
  )
  await wait(0)
  return calls
}

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

function type(message: string) {
  fireEvent.change(screen.getByLabelText('Your message'), { target: { value: message } })
  fireEvent.click(screen.getByRole('button', { name: 'Send' }))
}
async function send(message: string) {
  type(message)
  await wait(2500)
}

const log = () => screen.getByRole('log')
/** Each entry of the conversation as its text, without who said it or when. */
const messages = () => [...log().querySelectorAll('.message p, .crisis__text, .error p:first-child')]
  .map((p) => p.textContent!.replace(/^(You|TheraScape): /, ''))
const paragraphs = (block: Element) => [...block.querySelectorAll('.crisis__text p')].map((p) => p.textContent).join('\n\n')
const moods = () => [...document.querySelectorAll('.chat__moods li span')].map((e) => e.textContent)
const currentMood = () => document.querySelector('.chat__mood summary strong')!.textContent!.trim()
const status = () => document.querySelector('.chat__status')!.textContent

const HELLO = greeting('demo', 'Sam')

describe('check-in', () => {
  it('follows the reply to every sixth message', async () => {
    await open()
    for (let i = 1; i <= 12; i++) await send(`message ${i}`)

    const all = messages()
    const checkIns = all.flatMap((text, i) => (CHECK_INS.includes(text) ? [[all[i - 2], all[i - 1]]] : []))
    expect(checkIns).toEqual([['message 6', 'ok'], ['message 12', 'ok']])
  })

  it('counts the restored messages', async () => {
    await open({ saved: Array.from({ length: 5 }, (_, i) => ({ sender: 'user', content: `old ${i}` })) })

    await send('sixth message')

    expect(CHECK_INS).toContain(messages().at(-1))
  })

  it('does not follow a crisis reply', async () => {
    await open({ reply: (m) => (m === 'sixth' ? { success: true, crisis: true, response: 'helplines' } : { success: true, response: 'ok' }) })
    for (const message of ['1', '2', '3', '4', '5', 'sixth']) await send(message)

    expect(messages().slice(-2)).toEqual(['sixth', 'helplines'])
  })
})

it('lists a mood for real messages only: none on load, none for a crisis', async () => {
  await open({
    saved: [{ sender: 'user', content: 'earlier' }, { sender: 'bot', content: 'earlier reply', emotion: 'Happy' }],
    reply: (m) => (m === 'crisis' ? { success: true, crisis: true, response: 'helplines', emotion: 'Sad' }
      : { success: true, response: 'ok', emotion: 'Sad' }),
  })
  expect(moods()).toEqual([])

  await send('first')
  await send('crisis')
  expect(currentMood()).toBe('-')
  await send('second')

  expect(moods()).toEqual(['Sad', 'Sad'])
  expect(currentMood()).toBe('😔 Sad')
})

describe('the mood after a reload', () => {
  const reply = (emotion: string): Saved => ({ sender: 'bot', content: 'reply', emotion })
  const said: Saved = { sender: 'user', content: 'x' }

  it.each([['demo', GUEST], ['account', SAM]])('is that of the last reply (%s)', async (_, session) => {
    await open({ session, saved: [said, reply('Happy'), said, reply('Stressed')] })
    if (session === SAM) {
      fireEvent.click(screen.getByRole('button', { name: 'Continue Chat' }))
      await wait(0)
    }

    expect(currentMood()).toBe('😵 Stressed')
    expect(moods()).toEqual([]) // the recent list is for this visit only
  })

  it('stays empty when the conversation ends in a crisis reply', async () => {
    await open({ saved: [said, reply('Happy'), said, { sender: 'bot', content: 'helplines', crisis: true }] })

    expect(currentMood()).toBe('-')
  })
})

it('says where to see videos, until the new chat shows them', async () => {
  await open({ reply: () => ({ success: true, response: 'below', videos: [{ id: 'abc' }] }) })

  await send('send me a video')

  expect(messages().slice(-2)).toEqual(['below', VIDEOS_NOTE])
  expect(screen.getByRole('link', { name: 'Videos and voice: current chat' }).getAttribute('href')).toBe('/chat')
})

describe('crisis reply', () => {
  const REPLY = 'Please talk to someone.\n\nTele-MANAS: 14416'
  const expectBlock = () => {
    const block = within(log()).getByRole('alert')
    expect(block.className).toBe('crisis')
    expect(paragraphs(block)).toBe(REPLY)
    expect([...block.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Call Tele-MANAS 14416', 'tel:14416'], ['Call 1-800-891-4416', 'tel:18008914416'], ['Call 112', 'tel:112']])
  }

  it('is a distinct block with call buttons', async () => {
    await open({ reply: () => ({ success: true, crisis: true, response: REPLY, videos: [] }) })

    await send('a message Flask flags')

    expectBlock()
  })

  it.each([['demo', GUEST], ['account', SAM]])('is the same block when restored (%s)', async (_, session) => {
    await open({ session, saved: [{ sender: 'user', content: 'x' }, { sender: 'bot', content: REPLY, crisis: true }] })
    if (session === SAM) {
      fireEvent.click(screen.getByRole('button', { name: 'Continue Chat' }))
      await wait(0)
    }

    expectBlock()
  })

  it('leaves later replies with their helpline line, as Flask sends them', async () => {
    await open({ reply: (m) => (m === 'first' ? { success: true, crisis: true, response: REPLY }
      : { success: true, response: `Tell me more.\n\n${HELPLINE_NOTE}` }) })

    await send('first')
    await send('second')

    expect(messages().at(-1)).toBe(`Tell me more.\n\n${HELPLINE_NOTE}`)
  })

  it('is still there after looking at Help, without asking again', async () => {
    const calls = await open({ session: SAM, reply: () => ({ success: true, crisis: true, response: REPLY }) })
    await send('a message Flask flags')

    fireEvent.click(screen.getByRole('link', { name: 'Help' }))
    fireEvent.click(screen.getByRole('link', { name: 'Chat' }))

    expectBlock()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(calls.filter((url) => url === '/check_previous_conversation')).toHaveLength(1)
  })
})

it('puts the companion beside AI replies only, with the notice outside the list', async () => {
  await open({ reply: (m) => (m === 'crisis' ? { success: true, crisis: true, response: 'helplines' } : { success: true, response: 'ok' }) })

  await send('hello')
  await send('crisis')

  expect(log().querySelectorAll('.companion')).toHaveLength(2) // the greeting and one reply
  expect(log().querySelectorAll('.reply .message--bot')).toHaveLength(2)
  expect(within(log()).getByRole('alert').closest('.reply')).toBeNull()
  expect(log().textContent).not.toContain(CHAT_DISCLAIMER)
  expect(screen.getByText(CHAT_DISCLAIMER)).toBeTruthy()
})

it('shows replies and history as plain text, never HTML or links', async () => {
  const nasty = '<img src=x onerror=alert(1)> <a href="https://example.com">see</a> [b](http://x.y) www.example.com'
  await open({ saved: [{ sender: 'bot', content: nasty }], reply: () => ({ success: true, response: nasty }) })

  await send('hello')

  expect(messages().filter((text) => text === nasty)).toHaveLength(2)
  expect(log().querySelectorAll('img, a')).toHaveLength(0)
})

describe('errors keep the helpline line', () => {
  it.each([
    ['Flask reports a failure', { success: false, error: 'boom' }, NOT_PROCESSED],
    ['there is no connection', 'offline', NOT_REACHED],
  ] as const)('when %s', async (_, answer, text) => {
    await open({ reply: () => answer })

    await send('hello')

    const alert = within(log()).getByRole('alert')
    expect([...alert.children].map((p) => p.textContent)).toEqual([text, HELPLINE_NOTE])
    expect(alert.textContent).not.toContain('boom')
    expect(status()).toBe(READY_STATUS)
    expect(currentMood()).toBe('-')
  })
})

describe('starting', () => {
  it('greets a demo without asking', async () => {
    const calls = await open()

    expect(messages()).toEqual([HELLO])
    expect(calls).not.toContain('/check_previous_conversation')
  })

  it('shows what a demo already said, without a greeting', async () => {
    await open({ saved: [{ sender: 'user', content: 'hi' }, { sender: 'bot', content: 'hello' }] })

    expect(messages()).toEqual(['hi', 'hello'])
  })

  it('greets an account with nothing saved', async () => {
    await open({ session: SAM })

    expect(messages()).toEqual([greeting('user', 'Sam')])
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  const saved: Saved[] = [{ sender: 'user', content: 'hi' }, { sender: 'bot', content: 'hello' }]

  it.each(['Continue Chat', 'Escape'])('restores the conversation on %s', async (choice) => {
    const calls = await open({ session: SAM, saved })
    const dialog = screen.getByRole('dialog', { name: 'Welcome back!' })
    expect(messages()).toEqual([])

    if (choice === 'Escape') fireEvent(dialog, new Event('cancel', { cancelable: true }))
    else fireEvent.click(screen.getByRole('button', { name: choice }))
    await wait(0)

    expect(messages()).toEqual(['hi', 'hello'])
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(calls).not.toContain('/clear_conversation')
  })

  it.each([[true, [greeting('user', 'Sam')]], [false, [NOT_CLEARED, greeting('user', 'Sam')]]])(
    'Start Fresh clears it (cleared: %s)', async (clears, shown) => {
      const calls = await open({ session: SAM, saved, clears })

      fireEvent.click(screen.getByRole('button', { name: 'Start Fresh' }))
      await wait(0)

      expect(calls).toContain('/clear_conversation')
      expect(messages().sort()).toEqual([...shown].sort())
    })

  it('forgets the conversation when the visit ends', async () => {
    await open()
    await send('private words')

    fireEvent.click(screen.getByRole('button', { name: 'Exit Demo' }))
    await wait(0)

    expect(document.body.textContent).not.toContain('private words')
  })
})

describe('while waiting', () => {
  it('shows that a reply is coming, then that it is ready', async () => {
    await open()
    expect(status()).toMatch(/^Good (morning|afternoon|evening)/)

    type('hello')
    expect(status()).toBe(BUSY_STATUS)
    expect(currentMood()).toBe('Analyzing...')
    expect(screen.getByRole('img', { name: 'TheraScape is typing' })).toBeTruthy()
    await wait(2500)

    expect(status()).toBe(READY_STATUS)
    expect(screen.queryByRole('img', { name: 'TheraScape is typing' })).toBeNull()
  })

  it('counts the session time', async () => {
    await open()

    await wait(65_000)

    expect(screen.getByRole('timer').textContent).toBe('01:05')
  })

  it('does not send an empty message', async () => {
    const calls = await open()

    await send('   ')

    expect(calls).not.toContain('/chat')
    expect(messages()).toEqual([HELLO])
  })
})
