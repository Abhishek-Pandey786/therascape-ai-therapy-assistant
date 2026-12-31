// Layered forest drawn in code: sky with moon and stars, far ridge, middle
// pines, mist, near pines. Each moving layer is its own element, so the browser
// can move it without redrawing the others.
import { FAR, MIDDLE_LAND, MIDDLE_TREES, NEAR_LAND, NEAR_TREES, UNDERGROWTH, type Tree } from './forest'

// [left %, top %, size px]
const STARS = [
  [6, 17, 2], [14, 33, 1.5], [21, 9, 1.5], [33, 24, 2], [47, 15, 1.5], [58, 29, 1.5],
  [66, 8, 2], [79, 36, 1.5], [88, 12, 2], [95, 27, 1.5], [9, 48, 1.5], [91, 46, 2],
]
const FIREFLIES = [[12, 68], [27, 80], [44, 62], [63, 74], [78, 58], [90, 82]]

const shapes = (trees: Tree[]) => trees.map((tree) => tree.path).join('')

function Layer({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <svg className={className} viewBox="0 0 1440 600" preserveAspectRatio="xMidYMax slice">
      {children}
    </svg>
  )
}

export function ForestBackground() {
  return (
    <div className="forest" aria-hidden="true">
      {STARS.map(([left, top, size]) => (
        <span key={left} className="forest__star"
          style={{ left: `${left}%`, top: `${top}%`, width: size, height: size }} />
      ))}
      <span className="forest__moon" />
      <Layer>
        <path d={FAR} fill="#44705f" />
        <path d={shapes(MIDDLE_TREES)} fill="#2a5442" />
        <path d={shapes(UNDERGROWTH)} fill="#2a5442" />
        <path d={MIDDLE_LAND} fill="#2a5442" />
      </Layer>
      <div className="forest__mist" />
      <Layer className="forest__near">
        <path d={shapes(NEAR_TREES)} fill="#0f2a22" />
        <path d={NEAR_LAND} fill="#0f2a22" />
      </Layer>
      {FIREFLIES.map(([left, top], i) => (
        <span key={left} className="forest__firefly"
          style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${-i * 1.7}s` }} />
      ))}
    </div>
  )
}
