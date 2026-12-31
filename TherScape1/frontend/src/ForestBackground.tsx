// Layered forest drawn in code: far ridge, mid pines, mist, near foliage.

// One pine as a path: three stacked triangles, standing on (x, base)
function pine(x: number, base: number, height: number) {
  const half = height * 0.26
  return [0, 1, 2]
    .map((tier) => {
      const bottom = base - tier * height * 0.25
      const width = half * (1 - tier * 0.22)
      return `M${x - width} ${bottom}L${x} ${bottom - height * 0.5}L${x + width} ${bottom}Z`
    })
    .join('')
}

// Uneven but the same on every render
function pines(count: number, base: number, height: number) {
  return Array.from({ length: count }, (_, i) => {
    const wobble = ((i * 37) % 17) / 17
    return pine((i + wobble * 0.6) * (1440 / (count - 1)), base + wobble * 24, height * (0.7 + wobble * 0.6))
  }).join('')
}

const FAR = 'M0 430 Q180 330 390 400 T790 385 T1140 360 T1440 395 V600 H0Z'
const MIDDLE = pines(26, 525, 150) + 'M0 515H1440V600H0Z'
const NEAR = pines(9, 615, 260) + 'M0 575Q360 540 720 575T1440 565V600H0Z'
const FIREFLIES = [[12, 68], [27, 80], [44, 62], [63, 74], [78, 58], [90, 82]]

export function ForestBackground() {
  return (
    <div className="forest" aria-hidden="true">
      <svg viewBox="0 0 1440 600" preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id="mist" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#eef3ec" stopOpacity="0" />
            <stop offset="0.6" stopColor="#eef3ec" stopOpacity="0.45" />
            <stop offset="1" stopColor="#eef3ec" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={FAR} fill="#4f7f6c" />
        <path d={MIDDLE} fill="#2f5d46" />
        <rect className="forest__mist" x="-100" y="420" width="1640" height="150" fill="url(#mist)" />
        <path className="forest__near" d={NEAR} fill="#0f2a22" />
      </svg>
      {FIREFLIES.map(([left, top], i) => (
        <span key={left} className="forest__firefly"
          style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${-i * 1.7}s` }} />
      ))}
    </div>
  )
}
