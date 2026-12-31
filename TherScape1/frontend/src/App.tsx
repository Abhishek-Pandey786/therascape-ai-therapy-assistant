import { useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router'
import { Demo, Login, Register, Welcome } from './account'
import { ErrorMessage, post } from './api'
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

const SIGNED_OUT_SCREENS = ['/welcome', '/login', '/register', '/demo']

const CONFIRM_LOGOUT =
  'Log out? Your saved moods stay in your account, but this conversation will be cleared.'

/** Signed out: Help, and the way in. Signed in: name, "not saved" label and the way out. */
function Account({ session, onLeave }: { session: Session | null; onLeave: () => void }) {
  const { pathname } = useLocation()
  // Help is offered before the session is known, too
  if (!session || session.mode === 'none') {
    return (
      <div className="topbar__who">
        <NavLink to="/help" className="help-button"><HelpIcon />Help</NavLink>
        {!SIGNED_OUT_SCREENS.includes(pathname) && <Link to="/welcome">Sign in</Link>}
      </div>
    )
  }
  const demo = session.mode === 'demo'
  return (
    <div className="topbar__who">
      <span>{demo ? `${session.name} · Demo, not saved` : session.name}</span>
      <button type="button" onClick={onLeave}>{demo ? 'Exit Demo' : 'Log out'}</button>
    </div>
  )
}

export function App() {
  const [session, refresh] = useSession()
  const navigate = useNavigate()
  const [leaveError, setLeaveError] = useState('')

  async function leave() {
    if (session?.mode === 'user' && !window.confirm(CONFIRM_LOGOUT)) return
    const failed = await post('/api/logout')
    setLeaveError(failed ?? '')
    if (failed) return
    await refresh()
    navigate('/welcome')
  }

  const signedIn = session?.mode === 'demo' || session?.mode === 'user'

  return (
    <>
      <ForestBackground />
      <div className={signedIn ? 'shell' : 'shell shell--bare'}>
        <header className="topbar">
          <strong>TheraScape</strong>
          <Account session={session} onLeave={leave} />
        </header>
        {/* The whole app is a demo, so this shows on every screen for everyone */}
        <p className="notice" role="note">{DEMO_NOTICE}</p>
        <main className="page">
          {leaveError && <ErrorMessage message={leaveError} />}
          <Routes>
            <Route index element={session && <Navigate to={session.mode === 'none' ? '/welcome' : '/chat'} replace />} />
            <Route path="/welcome" element={<Welcome />} />
            <Route path="/register" element={<Register />} />
            <Route path="/login" element={<Login onSessionChange={refresh} />} />
            <Route path="/demo" element={<Demo onSessionChange={refresh} />} />
            {SCREENS.map(({ path, Page }) => (
              <Route key={path} path={path} element={<Page signedOut={session?.mode === 'none'} />} />
            ))}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        {signedIn && (
          <nav className="nav" aria-label="Main">
            {SCREENS.map(({ path, label, Icon }) => (
              <NavLink key={path} to={path}>
                <Icon />
                {label}
              </NavLink>
            ))}
          </nav>
        )}
      </div>
    </>
  )
}
