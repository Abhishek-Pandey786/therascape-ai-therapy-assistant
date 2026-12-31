// Shapes for the forest background. Randomness is seeded, so it never changes
// between renders or builds. The drawing area is 1440 x 600.

export type Tree = { x: number; base: number; height: number; path: string }

function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const n = (value: number) => Math.round(value * 10) / 10

// A pine with ragged, drooping boughs; each side is uneven in its own way
function pine(random: () => number, x: number, base: number, height: number) {
  const top = base - height
  const half = height * (0.17 + random() * 0.09)
  const tiers = 6 + Math.floor(random() * 4)
  const lean = (random() - 0.5) * height * 0.04
  const side = (direction: 1 | -1) =>
    Array.from({ length: tiers }, (_, i) => {
      const depth = (i + 1) / tiers
      const y = top + height * 0.9 * depth
      const width = half * (0.2 + 0.8 * depth) * (0.75 + random() * 0.45)
      const centre = x + lean * (1 - depth)
      const tip = [centre + direction * width, y + (random() * height) / tiers / 3]
      const notch = [centre + direction * width * (0.3 + random() * 0.2), y - height / tiers / 6]
      return [tip, notch]
    }).flat()
  const points = [[x + lean, top], ...side(1), [x + height * 0.02, base],
    [x - height * 0.02, base], ...side(-1).reverse()]
  return 'M' + points.map(([px, py]) => `${n(px)} ${n(py)}`).join('L') + 'Z'
}

/** Trees at uneven spacing, each planted a little below the ground line. */
function row(seed: number, ground: (x: number) => number, spacing: number, height: number): Tree[] {
  const random = seeded(seed)
  const trees: Tree[] = []
  for (let x = -20; x < 1470; x += spacing * (0.45 + random() * 1.1)) {
    const base = ground(x) + 14 + random() * 14
    const tall = height * (0.6 + random() * 0.75)
    trees.push({ x, base, height: tall, path: pine(random, x, base, tall) })
  }
  return trees
}

function land(ground: (x: number) => number) {
  const points = Array.from({ length: 37 }, (_, i) => `L${i * 40} ${n(ground(i * 40))}`).join('')
  return `M0 600${points}V600Z`
}

export const middleGround = (x: number) => 505 + 14 * Math.sin(x / 190) + 7 * Math.sin(x / 71)
export const nearGround = (x: number) => 570 + 12 * Math.sin(x / 230 + 2)

export const FAR = 'M0 430 C120 360 250 340 390 395 S640 430 780 385 S1010 330 1150 362 S1330 420 1440 390 V600 H0Z'
export const MIDDLE_TREES = row(7, middleGround, 46, 130)
// The visible edge sits above the ground line, to cover the lowest gaps
export const MIDDLE_LAND = land((x) => middleGround(x) - 12)
// Small pines packed along the ground, so no light shows between the trunks
export const UNDERGROWTH = row(11, middleGround, 13, 52)
export const NEAR_TREES = row(23, nearGround, 165, 235)
export const NEAR_LAND = land(nearGround)
