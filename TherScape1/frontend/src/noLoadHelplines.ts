// Build step: put the crisis information inside #root in index.html. React
// replaces it when the app starts; if the scripts never load or run, it stays.
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Plugin } from 'vite'
import { HelpContent } from './Helplines'

export const PLACEHOLDER = '<!--helplines-->'

export function addHelplines(html: string) {
  const content = renderToStaticMarkup(createElement(HelpContent))
  return html.replace(PLACEHOLDER, () => `<div class="fallback">${content}</div>`)
}

export const noLoadHelplines = (): Plugin => ({
  name: 'no-load-helplines',
  transformIndexHtml: addHelplines,
})
