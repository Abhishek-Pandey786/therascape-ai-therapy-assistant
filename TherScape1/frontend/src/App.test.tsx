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
  it('moves between the four screens', () => {
    open('/chat')

    for (const name of ['Mood', 'Calm Zone', 'Help', 'Chat']) {
      fireEvent.click(screen.getByRole('link', { name }))
      expect(heading()).toBe(name)
    }
  })

  it('sends an unknown address to the chat screen', () => {
    open('/nowhere')

    expect(heading()).toBe('Chat')
  })
})

describe('demo notice', () => {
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

    expect(await screen.findByText('Not signed in')).toBeTruthy()
  })
})

it('offers the helplines as call links on the Help screen', () => {
  open('/help')

  const calls = screen.getAllByRole('link')
    .map((link) => link.getAttribute('href'))
    .filter((href) => href?.startsWith('tel:'))
  expect(calls).toEqual(['tel:14416', 'tel:18008914416', 'tel:112'])
})
