import { Navigate, NavLink, Route, Routes } from 'react-router'
import { ForestBackground } from './ForestBackground'
import { CalmIcon, ChatIcon, HelpIcon, MoodIcon } from './icons'
import { CalmPage, ChatPage, HelpPage, MoodPage } from './pages'
import { useSession, type Session } from './session'

export const DEMO_NOTICE = 'Demo only. Use made-up messages, not personal information.'

const SCREENS = [
  { path: '/chat', label: 'Chat', Icon: ChatIcon, Page: ChatPage },
  { path: '/mood', label: 'Mood', Icon: MoodIcon, Page: MoodPage },
  { path: '/calm', label: 'Calm Zone', Icon: CalmIcon, Page: CalmPage },
  { path: '/help', label: 'Help', Icon: HelpIcon, Page: HelpPage },
]

function who(session: Session | null) {
  if (!session) return ''
  if (session.mode === 'none') return 'Not signed in'
  return session.mode === 'demo' ? `${session.name} · Demo, not saved` : session.name
}

export function App() {
  const session = useSession()

  return (
    <>
      <ForestBackground />
      <div className="shell">
        <header className="topbar">
          <strong>TheraScape</strong>
          <span className="topbar__who">{who(session)}</span>
        </header>
        {/* The whole app is a demo, so this shows on every screen for everyone */}
        <p className="notice" role="note">{DEMO_NOTICE}</p>
        <main className="page">
          <Routes>
            {SCREENS.map(({ path, Page }) => (
              <Route key={path} path={path} element={<Page />} />
            ))}
            <Route path="*" element={<Navigate to="/chat" replace />} />
          </Routes>
        </main>
        <nav className="nav" aria-label="Main">
          {SCREENS.map(({ path, label, Icon }) => (
            <NavLink key={path} to={path}>
              <Icon />
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
    </>
  )
}
