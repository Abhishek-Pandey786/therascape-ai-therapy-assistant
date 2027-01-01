import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import expected from './fixtures/helpPage.json'
import indexHtml from '../index.html?raw'
import { CrashFallback } from './CrashFallback'
import { HelpContent } from './Helplines'
import { addHelplines, PLACEHOLDER } from './noLoadHelplines'

afterEach(cleanup)

const squash = (text: string) => text.replace(/\s+/g, ' ').trim()

// Every piece of text and every link, in order
function read(root: Element) {
  const copy = root.cloneNode(true) as Element
  // The shortcuts repeat numbers listed below; the disclaimer is checked on its own
  copy.querySelectorAll('.calls, .disclaimer').forEach((e) => e.remove())
  return {
    text: [...copy.querySelectorAll('h1, h2, h3, p, li, .contact-method')].map((e) => squash(e.textContent!)),
    links: [...copy.querySelectorAll('a')].map((a) => [squash(a.textContent!), a.getAttribute('href')]),
  }
}

// The wording and links of the crisis page this app replaced
const page = { text: expected.text, links: expected.links }

describe('help page', () => {
  it('says exactly what the earlier crisis page said, with the same links', () => {
    const { container } = render(<HelpContent />)

    expect(expected.links.length).toBeGreaterThan(15)
    expect(read(container)).toEqual(page)
    expect(squash(container.querySelector('.disclaimer')!.textContent!)).toBe(expected.disclaimer)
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

    expect(read(built.querySelector('#root')!)).toEqual(page)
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
