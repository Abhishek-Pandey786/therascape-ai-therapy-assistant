import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { BOX, DIZZY_NOTE, FOUR_SEVEN_EIGHT, position } from './BreathingGuide'
import coping from '../../app/templates/coping_strategies.html?raw'
import breathing from '../../app/templates/breathing_exercises.html?raw'
import mindfulness from '../../app/templates/mindfulness.html?raw'
import css from './theme.css?raw'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function open(path: string) {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ mode: 'demo', name: 'Sam' }) })))
  render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)
  await act(async () => {})
}

const wait = (seconds: number) => act(() => vi.advanceTimersByTimeAsync(seconds * 1000))
const click = (name: string) => act(async () => { fireEvent.click(screen.getByRole('button', { name })) })
const tidy = (text: string) => text.replace(/\s+/g, ' ').trim()

/** Every heading, paragraph and list item a browser shows on an old page, outside its sidebar. */
function oldText(html: string) {
  const page = new DOMParser().parseFromString(html, 'text/html')
  page.querySelectorAll('aside, script, .material-icons, i, button, .back-to-chat, [class*="animation"]')
    .forEach((element) => element.remove())
  const pieces = [...page.body.querySelectorAll('h2, h3, h4, h5, p, li')]
    .map((element) => tidy(element.textContent!)).filter(Boolean)
  expect(pieces.length).toBeGreaterThan(20)
  return pieces
}

describe('the Calm Zone', () => {
  it('has a card for each set of tools, and keeps the dock on their pages', async () => {
    await open('/calm')
    const cards = [...document.querySelectorAll('.calm__tool h2')].map((h) => h.textContent)
    expect(cards).toEqual(['Coping Strategies', 'Breathing Exercises', 'Mindfulness Techniques'])

    await act(async () => { fireEvent.click(screen.getByRole('link', { name: /Breathing Exercises/ })) })

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Breathing Exercises')
    expect(screen.getByRole('link', { name: 'Calm Zone' }).classList).toContain('active')
    expect(document.querySelector('.dock__marker')).not.toBeNull()
  })

  it.each([
    ['coping', coping],
    ['breathing', breathing],
    ['mindfulness', mindfulness],
  ])('keeps every line of the old %s page', async (tool, html) => {
    await open(`/calm/${tool}`)
    const shown = tidy(document.querySelector('.calm')!.textContent!)
    const lost = oldText(html).filter((piece) => !shown.includes(piece))

    expect(lost).toEqual([])
  })

  it('has all five breathing exercises, two of them guided', async () => {
    await open('/calm/breathing')

    expect([...document.querySelectorAll('.technique > h2')].map((h) => h.textContent)).toEqual(
      ['4-7-8 Breathing', 'Box Breathing', 'Diaphragmatic Breathing', 'Alternate Nostril Breathing', 'Breath Counting'])
    expect(document.querySelectorAll('.guide')).toHaveLength(2)
    expect(screen.getAllByText(DIZZY_NOTE)).toHaveLength(2)
  })

  it('sends an unknown tool back to the cards', async () => {
    await open('/calm/nothing')

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Calm Zone')
  })
})

describe('the breathing guides', () => {
  const phase = () => screen.getByRole('timer').closest('.guide')!.querySelector('.guide__phase')!.textContent
  const count = () => screen.getByRole('timer').textContent

  it('counts 4-7-8 down and finishes after four rounds', async () => {
    await open('/calm/breathing')
    await click('Start 4-7-8 breathing')

    expect([phase(), count()]).toEqual(['Inhale through nose, 4 seconds', '4'])
    await wait(1)
    expect(count()).toBe('3')
    await wait(3)
    expect([phase(), count()]).toEqual(['Hold breath, 7 seconds', '7'])
    await wait(7)
    expect([phase(), count()]).toEqual(['Exhale through mouth, 8 seconds', '8'])
    await wait(8)
    expect(screen.getByText('Round 2 of 4')).toBeDefined()
    await wait(19 * 3)

    expect(screen.getByText('Finished. Well done.')).toBeDefined()
    expect(screen.getByRole('button', { name: 'Start 4-7-8 breathing' })).toBeDefined()
  })

  it('goes round the box until Stop is pressed', async () => {
    await open('/calm/breathing')
    await click('Start box breathing')
    await wait(12)
    expect([phase(), count()]).toEqual(['Hold, 4 seconds', '4'])
    await wait(16 * 20)
    expect(screen.getByText('Round 21')).toBeDefined()

    await click('Stop box breathing')

    expect(screen.queryByRole('timer')).toBeNull()
    expect(screen.getAllByText('Press Start when you are ready.')).toHaveLength(2)
  })

  it('stops its timer when the page is left', async () => {
    await open('/calm/breathing')
    const before = vi.getTimerCount()
    await click('Start box breathing')
    expect(vi.getTimerCount()).toBe(before + 1)

    await act(async () => { fireEvent.click(screen.getAllByRole('link', { name: '← Calm Zone' })[0]) })

    expect(vi.getTimerCount()).toBeLessThanOrEqual(before)
  })

  it('places each second in its phase', () => {
    expect(position(FOUR_SEVEN_EIGHT, 11)).toEqual({ round: 1, index: 2, left: 8 })
    expect(position(FOUR_SEVEN_EIGHT, 19 * 4)).toBeNull()
    expect(position(BOX, 3)).toEqual({ round: 1, index: 0, left: 1 })
  })

  it('hides the moving shape, not the countdown, when motion is paused or reduced', () => {
    expect(css).toContain(":root[data-motion='paused'] .guide__shape { display: none; }")
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'))
    expect(reduced).toContain('.guide__shape { display: none; }')
    expect(reduced).not.toContain('.guide__count { display: none')
  })
})
