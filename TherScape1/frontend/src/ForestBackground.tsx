// Layered forest drawn in code: sky with moon and stars, far ridge, middle
// pines, mist, near pines. Each moving layer is its own element, so the browser
// can move it without redrawing the others.
import { useEffect, useRef } from 'react'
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

/** Where the mouse is, from -1 to 1, for the stylesheet to shift layers by. */
function useParallax() {
  const forest = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let frame = 0
    const move = (event: PointerEvent) => {
      // Not for touch: there it would jump with every scroll
      if (event.pointerType !== 'mouse') return
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const style = forest.current?.style
        style?.setProperty('--px', ((event.clientX / innerWidth) * 2 - 1).toFixed(3))
        style?.setProperty('--py', ((event.clientY / innerHeight) * 2 - 1).toFixed(3))
      })
    }
    addEventListener('pointermove', move)
    return () => {
      removeEventListener('pointermove', move)
      cancelAnimationFrame(frame)
    }
  }, [])

  return forest
}

export function ForestBackground() {
  const forest = useParallax()
  return (
    <div className="forest" ref={forest} aria-hidden="true">
      {STARS.map(([left, top, size]) => (
        <span key={left} className="forest__star"
          style={{ left: `${left}%`, top: `${top}%`, width: size, height: size }} />
      ))}
      <span className="forest__moon" />
      <Layer className="forest__middle">
        <path d={FAR} fill="#44705f" />
        <path d={shapes(MIDDLE_TREES)} fill="#2a5442" />
        <path d={shapes(UNDERGROWTH)} fill="#2a5442" />
        <path d={MIDDLE_LAND} fill="#2a5442" />
      </Layer>
      <div className="forest__mist" />
      <div className="forest__mist forest__mist--high" />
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
