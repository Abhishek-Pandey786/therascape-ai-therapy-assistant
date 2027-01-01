import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App, DEMO_NOTICE } from './App'
import type { Session } from './session'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function open(path: string, session: Session = { mode: 'none', name: null }) {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => session })))
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

const heading = () => screen.getByRole('heading', { level: 1 }).textContent

describe('navigation', () => {
  it('moves between the four screens', async () => {
    open('/chat', { mode: 'demo', name: 'Tester' })
    await screen.findByRole('navigation')

    for (const [name, title] of [['Mood', 'Mood'], ['Calm Zone', 'Calm Zone'],
      ['Help', 'Crisis Helplines'], ['Chat', 'Chat']]) {
      fireEvent.click(screen.getByRole('link', { name }))
      expect(heading()).toBe(title)
      expect(document.title).toBe(`${title} · TheraScape`)
    }
  })

  it.each([
    ['none', 'Welcome to TheraScape'], ['demo', 'Chat'], ['user', 'Chat'],
  ] as const)('starts a visitor in mode "%s" on the right screen', async (mode, title) => {
    open('/nowhere', { mode, name: 'Sam' })

    expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe(title)
  })
})

describe('demo notice', () => {
  it('says to use made-up messages', () => {
    expect(DEMO_NOTICE).toBe('Demo only. Use made-up messages, not personal information.')
  })

  it.each(['/chat', '/mood', '/calm', '/help'])('is on %s', (path) => {
    open(path)

    expect(screen.getByRole('note').textContent).toBe(DEMO_NOTICE)
  })
})

describe('who is using the app', () => {
  it('marks a demo as not saved', async () => {
    open('/chat', { mode: 'demo', name: 'Tester' })

    expect(await screen.findByText('Tester · Demo, not saved')).toBeTruthy()
  })

  it('shows a logged-in name', async () => {
    open('/chat', { mode: 'user', name: 'Sam Lee' })

    expect(await screen.findByText('Sam Lee')).toBeTruthy()
    expect(screen.queryByText(/not saved/)).toBeNull()
  })

  it('still works when the session cannot be read', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('offline'))))
    render(<MemoryRouter initialEntries={['/help']}><App /></MemoryRouter>)

    expect(await screen.findByRole('link', { name: 'Sign in' })).toBeTruthy()
  })
})

describe('signed out', () => {
  it.each(['/welcome', '/login', '/register', '/demo'])('%s has a Help button and no navigation', async (path) => {
    open(path)
    await screen.findByRole('heading', { level: 1 })

    expect(screen.queryByRole('navigation')).toBeNull()
    fireEvent.click(screen.getByRole('link', { name: 'Help' }))
    expect(heading()).toBe('Crisis Helplines')
  })
})

it('shows the help page without signing in', () => {
  open('/help')

  expect(heading()).toBe('Crisis Helplines')
  expect(screen.getByRole('link', { name: 'Call 112' }).getAttribute('href')).toBe('tel:112')
})
