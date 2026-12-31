import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { App } from './App'

afterEach(cleanup)

it('points back to the current app', () => {
  render(<App />)

  expect(screen.getByRole('link', { name: 'Use the current app' }).getAttribute('href')).toBe('/')
})
