import { describe, expect, it } from 'vitest'
import css from './theme.css?raw'

function colour(name: string) {
  const hex = css.match(new RegExp(`--${name}: #([0-9a-f]{6});`))![1]
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
}

// A see-through colour with pure white behind it: the brightest it can ever look
function overWhite(name: string) {
  const [, r, g, b, alpha] = css.match(new RegExp(`--${name}: rgb\\((\\d+) (\\d+) (\\d+) / (\\d+)%\\);`))!.map(Number)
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
    ['mist', 'pine'], ['amber', 'pine'], ['pine', 'amber'],
    ['mist', 'field'], ['mist', 'alert-bg'], ['amber', 'alert-bg'], ['mist', 'moss'], ['soft', 'moss'],
    ['soft', 'pine'],
    ['mist', 'bubble'], ['soft', 'bubble'],
  ])('%s on %s is readable (WCAG AA)', (text, background) => {
    expect(contrast(colour(text), colour(background))).toBeGreaterThanOrEqual(4.5)
  })

  it.each(['mist', 'soft', 'mint', 'amber'])('%s text on glass is readable over pure white (WCAG AA)', (text) => {
    expect(contrast(colour(text), overWhite('glass'))).toBeGreaterThanOrEqual(4.5)
  })

  it('keeps the see-through notice readable over pure white (WCAG AA)', () => {
    expect(contrast(colour('mist'), overWhite('veil'))).toBeGreaterThanOrEqual(4.5)
  })

  it('never animates the crisis block', () => {
    expect(css).toMatch(/\.chat__log > :not\(\.crisis\) \{ animation: arrive/) // the entrance skips it
    expect(css).toMatch(/\.crisis, \.crisis \* \{ animation: none !important; transition: none !important; \}/)
    expect(css).toMatch(/\.shell--chat \.screen \{[^}]*animation: none/) // nor what it sits in
  })

  it('hides only the pause button then, not the sounds button beside it', () => {
    expect(css).toContain('.motion-toggle[aria-pressed] { display: none; }')
    expect(css).not.toMatch(/\.motion-toggle \{ display: none/)
  })

  it('stops all motion when reduced motion is asked for', () => {
    expect(css).toMatch(/prefers-reduced-motion: reduce\)[^}]*animation: none !important/)
    expect(css).toMatch(/prefers-reduced-motion: reduce\)[\s\S]*\.forest \* \{ translate: none !important/)
  })
})
