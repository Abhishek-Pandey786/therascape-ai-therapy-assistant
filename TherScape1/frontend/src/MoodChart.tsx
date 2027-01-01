// A line chart drawn for this project: one series, one axis, with the same
// numbers as a table for anyone who cannot see it.
import { useEffect, useRef, useState } from 'react'

export type Point = {
  value: number
  axis: string[] // the lines under the point: a time, then a date
  when: string
  text: string // what the point is, in words
}

const HEIGHT = 170
const TOP = 18
const BOTTOM = 34 // for two lines of time and date
const LABEL_WIDTH = 50

export function MoodChart({ name, points, ticks, columns, showValues = false }: {
  name: string
  points: Point[]
  ticks: { value: number; label: string }[]
  columns: [string, string]
  showValues?: boolean
}) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(320)

  // Drawn at its real size, so that the text does not grow or shrink with it
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.round(entry.contentRect.width))))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])

  const left = Math.max(...ticks.map((tick) => tick.label.length)) * 6 + 10
  const first = left + LABEL_WIDTH / 2
  const step = points.length > 1 ? (width - first - LABEL_WIDTH / 2) / (points.length - 1) : 0
  const x = (i: number) => (points.length > 1 ? first + i * step : (left + width) / 2)
  // The ticks run from the bottom of the chart to the top
  const low = Math.min(...ticks.map((tick) => tick.value))
  const high = Math.max(...ticks.map((tick) => tick.value))
  const y = (value: number) => TOP + ((high - value) / (high - low)) * (HEIGHT - TOP - BOTTOM)
  // Where the times would run into each other, label every other one, ending at the latest
  const every = step ? Math.ceil(LABEL_WIDTH / step) : 1
  const latest = points.at(-1)!

  return (
    <div className="chart" ref={box}>
      <svg width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} role="img"
        aria-label={`${name}: ${points.length} in all, latest ${latest.text}, ${latest.when}. The table below lists them.`}>
        {ticks.map((tick) => (
          <g key={tick.value}>
            <line className="chart__grid" x1={left} x2={width} y1={y(tick.value)} y2={y(tick.value)} />
            <text x={left - 6} y={y(tick.value) + 3.5} textAnchor="end">{tick.label}</text>
          </g>
        ))}
        <polyline className="chart__line" points={points.map((point, i) => `${x(i)},${y(point.value)}`).join(' ')} />
        {points.map((point, i) => (
          <g key={i}>
            <circle className="chart__dot" cx={x(i)} cy={y(point.value)} r="4.5" />
            {showValues && <text className="chart__value" x={x(i)} y={y(point.value) - 9} textAnchor="middle">{point.value}</text>}
            {(points.length - 1 - i) % every === 0 && point.axis.map((part, row) => (
              <text key={row} x={x(i)} y={HEIGHT - BOTTOM + 16 + row * 13} textAnchor="middle">{part}</text>
            ))}
            {/* A bigger target than the dot, for the tooltip */}
            <circle className="chart__target" cx={x(i)} cy={y(point.value)} r="12"><title>{`${point.text}, ${point.when}`}</title></circle>
          </g>
        ))}
      </svg>
      <details>
        <summary>Show as a table</summary>
        <table>
          <caption className="visually-hidden">{name}</caption>
          <thead><tr><th scope="col">{columns[0]}</th><th scope="col">{columns[1]}</th></tr></thead>
          <tbody>
            {points.map((point, i) => <tr key={i}><td>{point.when}</td><td>{point.text}</td></tr>)}
          </tbody>
        </table>
      </details>
    </div>
  )
}
