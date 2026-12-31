// Placeholders until each screen is built. Links to the current pages are
// plain anchors, so the browser leaves the new app.
import type { ReactNode } from 'react'
import { HelpContent } from './Helplines'

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card">
      <h1>{title}</h1>
      {children}
    </section>
  )
}

export const ChatPage = () => (
  <Card title="Chat">
    <p className="muted">The new chat screen is not built yet.</p>
    <p><a href="/chat">Open the current chat</a></p>
    <p className="muted">
      Not signed in yet? <a href="/auth">Sign in</a> or <a href="/demo">try the demo</a>.
    </p>
  </Card>
)

export const MoodPage = () => (
  <Card title="Mood">
    <p className="muted">The new mood screen is not built yet.</p>
    <p><a href="/dashboard">Open the current dashboard</a></p>
  </Card>
)

export const CalmPage = () => (
  <Card title="Calm Zone">
    <p className="muted">The new tools are not built yet. The current ones:</p>
    <p><a href="/breathing-exercises">Breathing exercises</a></p>
    <p><a href="/coping-strategies">Coping strategies</a></p>
    <p><a href="/mindfulness">Mindfulness</a></p>
  </Card>
)

export const HelpPage = HelpContent
