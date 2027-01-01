// The Mood page against a stand-in Flask.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { HELPLINE_NOTE } from './api'
import { App } from './App'
import { GUESS_NOTE, NO_CONVERSATION, NO_SAVED, NO_TREND } from './Mood'
import type { Session } from './session'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const noticed = (emotion: string, score: number, minute: number) =>
  ({ emotion, score, date: 'Thu', at: `2026-12-31T10:0${minute}:00+00:00` })
const saved = (mood: string, intensity: number | null, day: number) =>
  ({ mood, intensity, source: intensity == null ? 'chat' : 'check_in', createdAt: `2026-12-${day}T10:00:00Z` })

type Options = {
  session?: Session
  conversation?: object[]
  history?: object[] | 'error' | 'offline'
  goals?: string[]
  checkIn?: object
}
async function open({ session = { mode: 'user', name: 'Sam' }, conversation = [], history = [],
  goals = ['Practice 5 minutes of mindfulness'], checkIn = {} }: Options = {}) {
  const calls: { url: string; body?: string }[] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, options?: { body?: string }) => {
    calls.push({ url, body: options?.body })
    const json = (body: object) => ({ ok: true, json: async () => body })
    if (url === '/api/session') return json(session)
    if (url === '/get_mood_data') return json({ success: true, mood_data: conversation })
    if (url === '/api/mood-history') {
      if (history === 'offline') throw new Error('offline')
      if (history === 'error') return json({ success: false, message: 'Your saved moods could not be loaded.' })
      return json({ success: true, history })
    }
    if (url === '/api/therapeutic-goals') return json({ success: true, goals })
    if (url === '/api/analyze-mood') return json(checkIn)
    return json({ success: true })
  }))
  render(<MemoryRouter initialEntries={['/mood']}><App /></MemoryRouter>)
  await act(async () => {})
  return calls
}

const click = (name: string) => act(async () => { fireEvent.click(screen.getByRole('button', { name })) })
const card = (title: string) => within(screen.getByRole('heading', { name: title }).closest('section')!)
const rows = () => screen.getAllByRole('row').slice(1).map((row) => row.textContent)

describe('this conversation', () => {
  const conversation = [1, 2, 3, 4, 5].map((i) => noticed('Sad', 3, i)).concat(noticed('Happy', 9, 6))

  it('shows the current mood, the last five and a chart with its table', async () => {
    await open({ conversation })

    expect(card('Current mood').getByText('Happy')).toBeDefined()
    expect(card('Last 5').getAllByRole('listitem')).toHaveLength(5)
    const chart = screen.getByRole('img', { name: /Moods in this conversation: 6 in all, latest Happy, / })
    expect(chart.textContent).toContain('Dec')
    expect(chart.textContent).toMatch(/\d\d?:\d\d/)
    expect(chart.textContent).not.toContain('Thu')
    expect(rows()).toHaveLength(6)
    expect(rows()[5]).toMatch(/31.*\d\d?:\d\d.*Happy/)
  })

  it('spaces the levels evenly and calls the lowest "Angry, low"', async () => {
    await open({ conversation: [noticed('Angry', 2, 1), noticed('Sad', 3, 2), noticed('Happy', 9, 3)] })

    const chart = screen.getByRole('img')
    const lines = [...chart.querySelectorAll('.chart__grid')].map((line) => Number(line.getAttribute('y1')))
      .sort((a, b) => a - b)
    const gaps = lines.slice(1).map((y, i) => Math.round(y - lines[i]))
    expect(new Set(gaps).size).toBe(1)
    expect(chart.textContent).toContain('Angry, low')
    expect(chart.textContent).not.toContain('depressed')
    // Each point sits on its level's line
    for (const dot of chart.querySelectorAll('.chart__dot')) expect(lines).toContain(Number(dot.getAttribute('cy')))
  })

  it('says the labels are guesses, and is friendly when there are none', async () => {
    await open()

    expect(screen.getByText(GUESS_NOTE)).toBeDefined()
    expect(screen.getByText(NO_CONVERSATION, { exact: false })).toBeDefined()
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('is all a demo sees, and asks for nothing saved', async () => {
    const calls = await open({ session: { mode: 'demo', name: 'Sam' }, conversation })

    expect(screen.getByRole('heading', { name: 'This conversation' })).toBeDefined()
    expect(screen.queryByRole('button', { name: 'Saved history' })).toBeNull()
    expect(screen.queryByText('Check-in')).toBeNull()
    expect(calls.map((call) => call.url)).not.toContain('/api/mood-history')
  })
})

describe('saved history', () => {
  const history = [saved('anxious', null, 31), saved('happy', 8, 30), saved('sad', 3, 29)]

  async function view(options: Options = {}) {
    const calls = await open(options)
    await click('Saved history')
    return calls
  }

  it('shows the latest mood, the check-in trend with dates, and the goals', async () => {
    await view({ history })

    expect(card('Latest mood').getByText('Anxious')).toBeDefined()
    expect(card('Latest mood').getByText(/From chat · 31/)).toBeDefined()
    expect(rows()).toEqual([expect.stringMatching(/29.*Sad, 3 out of 10/), expect.stringMatching(/30.*Happy, 8 out of 10/)])
    expect(card('Suggestions you could try').getByText('Practice 5 minutes of mindfulness')).toBeDefined()
  })

  it('has friendly empty states', async () => {
    await view()

    expect(screen.getByText(NO_SAVED)).toBeDefined()
    expect(screen.getByText(NO_TREND)).toBeDefined()
  })

  it.each([
    ['error' as const, 'Your saved moods could not be loaded.'],
    ['offline' as const, 'Cannot reach TheraScape.'],
  ])('shows a failure (%s) with the helpline line, not an empty history', async (failure, message) => {
    await view({ history: failure })

    expect(screen.getByRole('alert').textContent).toContain(message)
    expect(screen.getByRole('alert').textContent).toContain(HELPLINE_NOTE)
    expect(screen.queryByText(NO_SAVED)).toBeNull()
  })

  async function checkIn(words: string, intensity?: string) {
    fireEvent.change(screen.getByLabelText('How are you feeling right now?'), { target: { value: words } })
    if (intensity) fireEvent.change(screen.getByRole('slider'), { target: { value: intensity } })
    await click('Save check-in')
  }

  it('saves a check-in with its intensity and reloads', async () => {
    const calls = await view({ checkIn: { success: true, saved: true, mood: { primaryMood: 'Happy' } } })

    await checkIn('a good day', '8')

    const sent = calls.find((call) => call.url === '/api/analyze-mood')!
    expect(JSON.parse(sent.body!)).toEqual({ text: 'a good day', intensity: 8, preferences: {} })
    expect(screen.getByText('Check-in saved: Happy, 8 out of 10.')).toBeDefined()
    expect(calls.filter((call) => call.url === '/api/mood-history')).toHaveLength(2)
  })

  it('asks for words before sending anything', async () => {
    const calls = await view()

    await checkIn('   ')

    expect(screen.getByRole('alert').textContent).toContain('Please describe how you are feeling.')
    expect(calls.map((call) => call.url)).not.toContain('/api/analyze-mood')
  })

  it('keeps the words when saving fails', async () => {
    await view({ checkIn: { success: false, message: 'Failed to store mood analysis' } })

    await checkIn('a long day')

    expect(screen.getByRole('alert').textContent).toContain(`Failed to store mood analysis${HELPLINE_NOTE}`)
    expect(screen.getByLabelText<HTMLTextAreaElement>('How are you feeling right now?').value).toBe('a long day')
  })

  it('answers a crisis check-in with the crisis block, which stays on the page', async () => {
    const calls = await view({ checkIn: { success: true, crisis: true, response: 'Tele-MANAS: 14416' } })

    await checkIn('made-up crisis words')
    await click('This conversation')

    expect(document.querySelector('.crisis')!.textContent).toContain('Tele-MANAS: 14416')
    expect([...document.querySelectorAll('.crisis__calls a')]).toHaveLength(3)
    // The keyboard is left at the block, not dropped
    expect(document.activeElement!.querySelector('.crisis')).not.toBeNull()
    expect(screen.queryByText('Check-in saved', { exact: false })).toBeNull()
    expect(calls.filter((call) => call.url === '/api/mood-history')).toHaveLength(1)
  })
})
