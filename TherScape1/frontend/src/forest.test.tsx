import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MIDDLE_TREES, middleGround, NEAR_TREES, nearGround, UNDERGROWTH } from './forest'
import { ForestBackground } from './ForestBackground'

afterEach(cleanup)

describe('forest', () => {
  it.each([['middle', MIDDLE_TREES, middleGround], ['near', NEAR_TREES, nearGround]] as const)(
    'plants every %s tree below the ground, so nothing shows through under it',
    (_, trees, ground) => {
      for (const tree of trees) expect(tree.base).toBeGreaterThan(ground(tree.x))
    },
  )

  it('packs small pines along the whole foot of the middle row', () => {
    const xs = [...UNDERGROWTH.map((tree) => tree.x), 1440]

    expect(xs[0]).toBeLessThanOrEqual(0)
    xs.slice(1).forEach((x, i) => expect(x - xs[i]).toBeLessThan(24))
  })

  it('varies height and spacing', () => {
    const heights = new Set(MIDDLE_TREES.map((tree) => Math.round(tree.height)))
    const gaps = new Set(MIDDLE_TREES.slice(1).map((tree, i) => Math.round(tree.x - MIDDLE_TREES[i].x)))

    expect(heights.size).toBeGreaterThan(MIDDLE_TREES.length / 2)
    expect(gaps.size).toBeGreaterThan(MIDDLE_TREES.length / 2)
  })

  it('follows the mouse, but not a finger', () => {
    vi.stubGlobal('requestAnimationFrame', (draw: () => void) => (draw(), 1))
    const { container } = render(<ForestBackground />)
    const forest = container.querySelector<HTMLElement>('.forest')!

    fireEvent.pointerMove(window, { pointerType: 'touch', clientX: 0, clientY: 0 })
    expect(forest.style.getPropertyValue('--px')).toBe('')

    fireEvent.pointerMove(window, { pointerType: 'mouse', clientX: innerWidth, clientY: 0 })
    expect(forest.style.getPropertyValue('--px')).toBe('1.000')
    expect(forest.style.getPropertyValue('--py')).toBe('-1.000')
    vi.unstubAllGlobals()
  })

  it('has a moon and a few stars, hidden from screen readers', () => {
    const { container } = render(<ForestBackground />)

    expect(container.querySelector('.forest')!.getAttribute('aria-hidden')).toBe('true')
    expect(container.querySelectorAll('.forest__moon')).toHaveLength(1)
    expect(container.querySelectorAll('.forest__star').length).toBeGreaterThan(5)
  })
})
