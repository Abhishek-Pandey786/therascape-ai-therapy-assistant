import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import currentPage from '../../app/templates/crisis.html?raw'
import indexHtml from '../index.html?raw'
import { CrashFallback } from './CrashFallback'
import { HelpContent } from './Helplines'
import { addHelplines, PLACEHOLDER } from './noLoadHelplines'

afterEach(cleanup)

const squash = (text: string) => text.replace(/\s+/g, ' ').trim()

// Every piece of text and every link, in order
function read(root: Element) {
  const copy = root.cloneNode(true) as Element
  // Icons, the old page's button and the new page's shortcuts are not content
  copy.querySelectorAll('.material-icons, .back-to-chat, .calls, .disclaimer').forEach((e) => e.remove())
  return {
    text: [...copy.querySelectorAll('h1, h2, h3, p, li, .contact-method')].map((e) => squash(e.textContent!)),
    links: [...copy.querySelectorAll('a')].map((a) => [squash(a.textContent!), a.getAttribute('href')]),
  }
}

const old = new DOMParser().parseFromString(currentPage, 'text/html')
const expected = read(old.querySelector('.content-area')!)
const disclaimer = squash(old.querySelector('.disclaimer')!.textContent!)

describe('help page', () => {
  it('says exactly what the current page says, with the same links', () => {
    const { container } = render(<HelpContent />)

    expect(expected.links.length).toBeGreaterThan(15)
    expect(read(container)).toEqual(expected)
    expect(squash(container.querySelector('.disclaimer')!.textContent!)).toBe(disclaimer)
  })

  it('only offers shortcuts to numbers the page also lists', () => {
    const { container } = render(<HelpContent />)
    const shortcuts = [...container.querySelectorAll('.calls a')].map((a) => a.getAttribute('href'))

    expect(shortcuts).toEqual(['tel:14416', 'tel:18008914416', 'tel:112'])
    shortcuts.forEach((href) => expect(expected.links.map(([, to]) => to)).toContain(href))
  })
})

describe('when the app cannot load', () => {
  it('index.html already holds the whole help page', () => {
    expect(indexHtml).toContain(`<div id="root">${PLACEHOLDER}</div>`)

    const built = new DOMParser().parseFromString(addHelplines(indexHtml), 'text/html')

    expect(read(built.querySelector('#root')!)).toEqual(expected)
  })

  it('a crash shows the helplines instead of a blank page', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const Broken = (): never => {
      throw new Error('broken')
    }

    render(<CrashFallback><Broken /></CrashFallback>)

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Crisis Helplines')
    vi.restoreAllMocks()
  })
})
