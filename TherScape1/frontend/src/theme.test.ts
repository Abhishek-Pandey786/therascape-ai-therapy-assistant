import { describe, expect, it } from 'vitest'
import css from './theme.css?raw'

function colour(name: string) {
  const hex = css.match(new RegExp(`--${name}: #([0-9a-f]{6});`))![1]
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
}

// WCAG 2 contrast ratio
function contrast(a: string, b: string) {
  const [light, dark] = [a, b]
    .map((name) => {
      const [r, g, b2] = colour(name).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b2
    })
    .sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

describe('theme', () => {
  it.each([
    ['ink', 'surface'], ['ink-soft', 'surface'], ['moss', 'surface'],
    ['mist', 'pine'], ['amber', 'pine'], ['mist', 'banner'], ['pine', 'surface'],
  ])('%s on %s is readable (WCAG AA)', (text, background) => {
    expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5)
  })

  it('stops all motion when reduced motion is asked for', () => {
    expect(css).toMatch(/prefers-reduced-motion: reduce\)[^}]*animation: none !important/)
  })
})
