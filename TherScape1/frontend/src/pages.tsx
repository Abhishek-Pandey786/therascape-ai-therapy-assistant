// The Help screen, and what Chat and Mood show before anyone is signed in.
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { HelpContent } from './Helplines'

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card">
      <h1>{title}</h1>
      {children}
    </section>
  )
}

export const ChatSignedOut = () => (
  <Card title="Chat">
    <p><Link to="/login">Log in</Link> or <Link to="/demo">try the demo</Link> to start chatting.</p>
  </Card>
)

export const MoodSignedOut = () => (
  <Card title="Mood">
    <p><Link to="/login">Log in</Link> or <Link to="/demo">try the demo</Link> to see your moods.</p>
  </Card>
)

export const HelpPage = HelpContent
