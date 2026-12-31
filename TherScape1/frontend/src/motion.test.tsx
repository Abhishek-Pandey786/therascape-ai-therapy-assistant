import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MotionToggle, STORAGE_KEY } from './motion'
import css from './theme.css?raw'

const stored = new Map<string, string>()

beforeEach(() => {
  stored.clear()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const button = () => screen.getByRole('button', { name: 'Pause motion' })
const state = () => [button().getAttribute('aria-pressed'), document.documentElement.dataset.motion]

describe('motion pause button', () => {
  it('pauses and plays, and remembers the choice for the next visit', () => {
    render(<MotionToggle />)
    expect(state()).toEqual(['false', 'on'])

    fireEvent.click(button())
    expect(state()).toEqual(['true', 'paused'])
    expect(stored.get(STORAGE_KEY)).toBe('paused')

    cleanup()
    render(<MotionToggle />)
    expect(state()).toEqual(['true', 'paused'])

    fireEvent.click(button())
    expect(state()).toEqual(['false', 'on'])
    expect(stored.get(STORAGE_KEY)).toBe('on')
  })

  it('still works when storage is blocked', () => {
    const blocked = () => {
      throw new Error('blocked')
    }
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked })
    render(<MotionToggle />)

    fireEvent.click(button())

    expect(state()).toEqual(['true', 'paused'])
  })

  it('is backed by the stylesheet', () => {
    expect(css).toMatch(/\[data-motion='paused'\] \*[^}]*animation: none !important/)
    expect(css).toMatch(/\[data-motion='paused'\] \.forest \* \{ translate: none !important/)
  })
})
