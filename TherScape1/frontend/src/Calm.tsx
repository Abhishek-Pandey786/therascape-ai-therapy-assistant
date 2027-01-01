// The Calm Zone: three cards, and a page of techniques behind each.
import type { ReactNode } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { BOX, BreathingGuide, FOUR_SEVEN_EIGHT, type Guide } from './BreathingGuide'
import { BREATHING, COPING, MINDFULNESS } from './calmContent'

const TOOLS = [
  { path: 'coping', title: 'Coping Strategies', content: COPING },
  { path: 'breathing', title: 'Breathing Exercises', content: BREATHING },
  { path: 'mindfulness', title: 'Mindfulness Techniques', content: MINDFULNESS },
]

const GUIDES: Record<string, Guide> = { '4-7-8 Breathing': FOUR_SEVEN_EIGHT, 'Box Breathing': BOX }

export function CalmPage() {
  return (
    <div className="calm">
      <section className="card">
        <h1>Calm Zone</h1>
        <p>Short exercises for a difficult moment, or any moment.</p>
      </section>
      {TOOLS.map(({ path, title, content }) => (
        <Link key={path} to={`/calm/${path}`} className="card calm__tool">
          <h2>{title}</h2>
          <p>{content.summary}</p>
        </Link>
      ))}
    </div>
  )
}

const Back = () => <Link to="/calm" className="calm__back">← Calm Zone</Link>

function Technique({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card technique">
      <h2>{title}</h2>
      {children}
    </section>
  )
}

export function CalmTool() {
  const { tool } = useParams()
  const found = TOOLS.find(({ path }) => path === tool)
  if (!found) return <Navigate to="/calm" replace />
  const { title, content } = found

  return (
    <div className="calm">
      <section className="card">
        <Back />
        <h1>{title}</h1>
        <p><strong>{content.summary}</strong></p>
        {content.intro}
      </section>
      {content.sections.map((section) => (
        <Technique key={section.title} title={section.title}>
          {GUIDES[section.title] && <BreathingGuide guide={GUIDES[section.title]} />}
          {section.body}
        </Technique>
      ))}
      <Back />
    </div>
  )
}
