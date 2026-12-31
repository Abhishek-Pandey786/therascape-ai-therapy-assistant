import { describe, expect, it } from 'vitest'
import css from './theme.css?raw'

function colour(name: string) {
  const hex = css.match(new RegExp(`--${name}: #([0-9a-f]{6});`))![1]
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
}

// The glass with pure white behind it: the brightest it can ever look
function glassOverWhite() {
  const [, r, g, b, alpha] = css.match(/--glass: rgb\((\d+) (\d+) (\d+) \/ (\d+)%\);/)!.map(Number)
  return [r, g, b].map((c) => (c * alpha + 255 * (100 - alpha)) / 100 / 255)
}

// WCAG 2 contrast ratio
function contrast(a: number[], b: number[]) {
  const [light, dark] = [a, b]
    .map((channels) => {
      const [r, g, b2] = channels.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b2
    })
    .sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

describe('theme', () => {
  it.each([
    ['mist', 'pine'], ['amber', 'pine'], ['pine', 'amber'], ['mist', 'banner'],
    ['mist', 'field'], ['mist', 'alert-bg'], ['amber', 'alert-bg'], ['mist', 'moss'], ['soft', 'moss'],
    ['soft', 'pine'],
  ])('%s on %s is readable (WCAG AA)', (text, background) => {
    expect(contrast(colour(text), colour(background))).toBeGreaterThanOrEqual(4.5)
  })

  it.each(['mist', 'soft', 'mint', 'amber'])('%s text on glass is readable over pure white (WCAG AA)', (text) => {
    expect(contrast(colour(text), glassOverWhite())).toBeGreaterThanOrEqual(4.5)
  })

  it('never animates the crisis block', () => {
    expect(css).toMatch(/\.crisis, \.crisis \* \{ animation: none !important; transition: none !important; \}/)
    expect(css).toMatch(/\.shell--chat \.screen \{[^}]*animation: none/) // nor what it sits in
  })

  it('stops all motion when reduced motion is asked for', () => {
    expect(css).toMatch(/prefers-reduced-motion: reduce\)[^}]*animation: none !important/)
    expect(css).toMatch(/prefers-reduced-motion: reduce\)[\s\S]*\.forest \* \{ translate: none !important/)
  })
})
