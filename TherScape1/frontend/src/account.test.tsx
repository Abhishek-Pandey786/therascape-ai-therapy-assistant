import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import crisisPy from '../../app/models/crisis.py?raw'
import { HELPLINE_NOTE, UNREACHABLE } from './api'
import { App } from './App'
import { DISCLAIMER } from './Helplines'
import type { Session } from './session'

// jsdom has <dialog> but cannot open it
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const NOBODY: Session = { mode: 'none', name: null }
type Reply = { success: boolean; message?: string }

/** A stand-in Flask: a POST gets the given reply, and success changes the session. */
function open(path: string, { session = NOBODY, reply = { success: true } as Reply, after = NOBODY } = {}) {
  let current = session
  const sent: [string, Record<string, string>][] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, options?: { body: string }) => {
    if (!options) return { ok: true, json: async () => current }
    sent.push([url, JSON.parse(options.body)])
    if (reply.success) current = after
    return { ok: reply.success, json: async () => reply }
  }))
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
  return sent
}

const heading = () => screen.getByRole('heading', { level: 1 }).textContent
const field = (label: RegExp) => screen.getByLabelText(label) as HTMLInputElement
const type = (label: RegExp, value: string) => fireEvent.change(field(label), { target: { value } })
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const SAM: Session = { mode: 'user', name: 'Sam Lee' }
const GUEST: Session = { mode: 'demo', name: 'Sam' }

function fillLogin() {
  type(/^Email/, 'sam@example.com')
  type(/^Password/, 'made-up-pass-1')
}

describe('welcome', () => {
  it('keeps the professional-treatment notice and offers three ways in', () => {
    open('/welcome')

    // Before the feature list and the buttons, where a phone shows it
    const notice = screen.getByText(DISCLAIMER)
    expect(notice.compareDocumentPosition(screen.getByRole('list'))).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    for (const name of ['Create account', 'Log in', 'Try the demo']) {
      expect(screen.getByRole('link', { name })).toBeTruthy()
    }
  })
})

describe('register', () => {
  it('goes to login with the email filled in and the password ready', async () => {
    const sent = open('/register')
    type(/^Name/, 'Sam Lee')
    fillLogin()

    press('Create account')

    expect(await screen.findByRole('status')).toBeTruthy()
    expect(field(/^Email/).value).toBe('sam@example.com')
    expect(field(/^Password/).value).toBe('')
    expect(document.activeElement).toBe(field(/^Password/))
    expect(sent).toEqual([['/api/register',
      { name: 'Sam Lee', email: 'sam@example.com', password: 'made-up-pass-1' }]])
  })
})

describe('errors', () => {
  it('uses the same helpline line as the server', () => {
    const quoted = crisisPy.match(/HELPLINE_NOTE = \(([\s\S]*?)\n\)/)![1]

    expect([...quoted.matchAll(/"([^"]*)"/g)].map((m) => m[1]).join('')).toBe(HELPLINE_NOTE)
  })

  it.each([
    ['wrong password', '/login', 'Log in', 'Wrong email or password.'],
    ['too many attempts', '/login', 'Log in', 'Too many attempts. Try again in 15 minutes.'],
    ['backend down', '/login', 'Log in', 'The account service is not available. Please try again later.'],
    ['existing email', '/register', 'Create account', 'That email is already registered.'],
    ['backend down on register', '/register', 'Create account', 'The account service is not available.'],
  ])('%s shows the message and the helpline line', async (_, path, button, message) => {
    open(path, { reply: { success: false, message } })
    if (path === '/register') type(/^Name/, 'Sam Lee')
    fillLogin()

    press(button)

    const alert = await screen.findByRole('alert')
    expect([...alert.children].map((p) => p.textContent)).toEqual([message, HELPLINE_NOTE])
    expect([...alert.querySelectorAll('a')].map((a) => a.getAttribute('href')))
      .toEqual(['tel:14416', 'tel:18008914416', 'tel:112'])
  })

  it('says so when TheraScape itself cannot be reached', async () => {
    open('/login')
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('offline'))))
    fillLogin()

    press('Log in')

    expect((await screen.findByRole('alert')).textContent).toBe(UNREACHABLE + HELPLINE_NOTE)
  })

  it('sends one request however often the button is pressed', async () => {
    const sent = open('/login', { after: SAM })
    fillLogin()

    press('Log in')
    press('Please wait…')

    await waitFor(() => expect(heading()).toBe('Chat'))
    expect(sent).toHaveLength(1)
  })
})

describe('demo', () => {
  it.each([[null, 'not-specified'], ['Female', 'female']])('sends the name and gender %s', async (choice, gender) => {
    const sent = open('/demo', { after: GUEST })
    type(/^Your name/, '  Sam  ')
    if (choice) fireEvent.click(screen.getByLabelText(choice))

    press('Start demo')

    expect(await screen.findByText('Sam · Demo, not saved')).toBeTruthy()
    expect(sent).toEqual([['/api/start-demo', { name: 'Sam', gender }]])
  })

  it('needs a name', async () => {
    const sent = open('/demo')
    type(/^Your name/, '   ')

    press('Start demo')

    expect((await screen.findByRole('alert')).textContent).toContain('Enter your name')
    expect(sent).toEqual([])
  })

  it('exits without asking and returns to the welcome screen', async () => {
    const sent = open('/chat', { session: GUEST })

    fireEvent.click(await screen.findByRole('button', { name: 'Exit Demo' }))

    await waitFor(() => expect(heading()).toBe('Welcome to TheraScape'))
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(sent).toEqual([['/api/logout', {}]])
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('log out', () => {
  const ask = async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Log out' }))
    return screen.getByRole('dialog', { name: 'Log out?' })
  }
  const answer = (name: string) => fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name }))

  it('asks in the page, and Cancel changes nothing', async () => {
    const sent = open('/chat', { session: SAM })
    const dialog = await ask()

    expect(dialog.textContent).toContain('this conversation will be cleared')
    answer('Cancel')

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(heading()).toBe('Chat')
    expect(sent).toEqual([])
  })

  it('closes on Escape', async () => {
    const sent = open('/chat', { session: SAM })
    const dialog = await ask()

    fireEvent(dialog, new Event('cancel', { cancelable: true }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(sent).toEqual([])
  })

  it('logs out when confirmed', async () => {
    const sent = open('/chat', { session: SAM })
    await ask()

    answer('Log out')

    await waitFor(() => expect(heading()).toBe('Welcome to TheraScape'))
    expect(sent).toEqual([['/api/logout', {}]])
  })

  it('stays signed in and says why when it fails', async () => {
    open('/chat', { session: SAM, reply: { success: false, message: 'Error during logout' } })
    await ask()

    answer('Log out')

    expect((await screen.findByRole('alert')).textContent).toContain(HELPLINE_NOTE)
    expect(screen.getByRole('button', { name: 'Log out' })).toBeTruthy()
  })
})
