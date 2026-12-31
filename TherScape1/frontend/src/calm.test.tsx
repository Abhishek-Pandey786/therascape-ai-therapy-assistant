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

// Left on the old mindfulness page after its main content, and removed on request:
// part of a second Loving-Kindness and a second Mindful Walking
const REMOVED = [
  'Begin by directing loving-kindness towards yourself. Repeat silently: "May I be happy. May I be well. May I be safe. May I be peaceful and at ease."',
  '"May I be happy. May I be well. May I be safe. May I be peaceful and at ease."',
  'Next, bring to mind someone you care deeply about and direct the same phrases towards them: "May you be happy. May you be well. May you be safe. May you be peaceful and at ease."',
  '"May you be happy. May you be well. May you be safe. May you be peaceful and at ease."',
  'Then, think of an acquaintance and repeat the same phrases.',
  'Next, think of someone with whom you have difficulty and direct the phrases towards them.',
  'Finally, direct loving-kindness towards all beings: "May all beings be happy. May all beings be well. May all beings be safe. May all beings be peaceful and at ease."',
  '"May all beings be happy. May all beings be well. May all beings be safe. May all beings be peaceful and at ease."',
  'If you find it difficult to generate feelings of loving-kindness, try recalling a time when you felt loved or when you genuinely cared for someone else.',
  'This practice combines physical activity with mindfulness, helping you stay present while moving your body.',
  'Find a quiet place where you can walk back and forth for 10-15 steps, or choose a path through a garden or park.',
  'Stand at one end, with your feet firmly planted on the ground.',
  'Become aware of your body, feeling the weight of your body on the soles of your feet.',
  'Begin to walk slowly, being aware of the lifting, moving, and placing of each foot.',
  'Notice the sensations in your feet and legs—heaviness, lightness, pressure, tingling.',
  'When you reach the end of your path, pause, breathe, and turn around mindfully.',
  'Continue walking back and forth, maintaining awareness of your movements.',
  'If your mind wanders, gently bring your attention back to the sensations of walking.',
  'Application',
  'You can practice mindful walking anywhere—in nature, in the city, or even walking from room to room in your home.',
]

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
    ['coping', coping, []],
    ['breathing', breathing, []],
    ['mindfulness', mindfulness, REMOVED],
  ])('keeps every line of the old %s page, apart from what was removed', async (tool, html, removed) => {
    await open(`/calm/${tool}`)
    const shown = tidy(document.querySelector('.calm')!.textContent!)
    const lost = oldText(html).filter((piece) => !shown.includes(piece))

    expect(lost).toEqual(removed)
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
