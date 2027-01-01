import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router'
import { Demo, Login, Register, Welcome } from './account'
import { ErrorMessage, post } from './api'
import { CalmPage, CalmTool } from './Calm'
import { ChatScreen } from './Chat'
import { createChat } from './chatStore'
import { ConfirmDialog } from './ConfirmDialog'
import { ForestBackground } from './ForestBackground'
import { CalmIcon, ChatIcon, HelpIcon, MoodIcon } from './icons'
import { MoodScreen } from './Mood'
import { MotionToggle } from './motion'
import { SoundControl } from './SoundControl'
import { createSounds } from './sounds'
import { ChatSignedOut, HelpPage, MoodSignedOut } from './pages'
import { useSession, type Session } from './session'
import { useVisibleHeight } from './useVisibleHeight'
import { createVoice } from './voice'
import { StopReading } from './VoiceControls'

export const DEMO_NOTICE = 'Demo only. Use made-up messages, not personal information.'

const SCREENS = [
  { path: '/chat', label: 'Chat', Icon: ChatIcon, Page: null }, // needs the conversation; see below
  { path: '/mood', label: 'Mood', Icon: MoodIcon, Page: null }, // as chat
  { path: '/calm', label: 'Calm Zone', Icon: CalmIcon, Page: CalmPage },
  { path: '/help', label: 'Help', Icon: HelpIcon, Page: HelpPage },
]

const SIGNED_OUT_SCREENS = ['/welcome', '/login', '/register', '/demo']

const LOGOUT_MESSAGE = 'Your saved moods stay in your account, but this conversation will be cleared.'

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

/** One floating bar with every screen, and a marker that slides to the open one. */
function Dock() {
  const { pathname } = useLocation()
  // The first part of the path: a Calm Zone tool is still the Calm Zone
  const open = SCREENS.findIndex((screen) => screen.path === `/${pathname.split('/')[1]}`)
  return (
    <nav className="dock" aria-label="Main">
      {open >= 0 && (
        <span className="dock__marker" aria-hidden="true" style={{ transform: `translateX(${open * 100}%)` }} />
      )}
      {SCREENS.map(({ path, label, Icon }) => (
        <NavLink key={path} to={path}>
          <Icon />
          {label}
        </NavLink>
      ))}
    </nav>
  )
}

export function App() {
  const { pathname } = useLocation()
  const page = useRef<HTMLElement>(null)

  // The page scrolls inside its own area: start each screen at the top, with
  // focus there so the arrow keys scroll it, unless a field has taken focus
  useEffect(() => {
    const area = page.current!
    area.scrollTop = 0
    if (document.activeElement === document.body) area.focus({ preventScroll: true })
  }, [pathname])

  const [session, refresh] = useSession()
  // The tab and screen readers name the screen by its heading
  useEffect(() => {
    const heading = page.current!.querySelector('h1')?.textContent
    document.title = heading ? `${heading} · TheraScape` : 'TheraScape'
  })
  const navigate = useNavigate()
  const [leaveError, setLeaveError] = useState('')

  const [asking, setAsking] = useState(false)

  // One conversation per signed-in visit: logging out or changing who is using
  // the app starts another, and late replies to the old one go nowhere
  const mode = session?.mode
  const name = session?.name ?? ''
  const chat = useMemo(() => (mode === 'demo' || mode === 'user' ? createChat(mode, name) : null), [mode, name])
  const voice = useMemo(() => chat && createVoice(chat), [chat])
  const [sounds] = useState(createSounds) // they carry on from screen to screen
  // Ending the conversation also ends its recording and reading aloud
  useEffect(() => voice?.attach(), [voice])
  useVisibleHeight()

  async function leave() {
    setAsking(false)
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
      <div className={chat && pathname === '/chat' ? 'shell shell--chat' : 'shell'}>
        <header className="topbar">
          <div className="topbar__brand">
            <strong>TheraScape</strong>
            <MotionToggle />
            <SoundControl sounds={sounds} voice={voice} />
          </div>
          {/* Only an account is asked first; leaving a demo loses nothing saved */}
          <Account session={session} onLeave={session?.mode === 'user' ? () => setAsking(true) : leave} />
        </header>
        {/* The whole app is a demo, so this shows on every screen for everyone */}
        <aside className="notice" aria-label="Demo notice"><span role="note">{DEMO_NOTICE}</span></aside>
        <main className="scroll" ref={page} tabIndex={-1}>
          <div className="page">
            {leaveError && <ErrorMessage message={leaveError} />}
            {/* Keyed, so every screen makes its entrance */}
            <div key={pathname} className="screen">
              <Routes>
                <Route index element={session && <Navigate to={session.mode === 'none' ? '/welcome' : '/chat'} replace />} />
                <Route path="/welcome" element={<Welcome />} />
                <Route path="/register" element={<Register />} />
                <Route path="/login" element={<Login onSessionChange={refresh} />} />
                <Route path="/demo" element={<Demo onSessionChange={refresh} />} />
              <Route path="/chat" element={session && (chat && voice ? <ChatScreen chat={chat} voice={voice} /> : <ChatSignedOut />)} />
              <Route path="/mood" element={session && (chat
                ? <MoodScreen chat={chat} mode={session.mode as 'demo' | 'user'} /> : <MoodSignedOut />)} />
              <Route path="/calm/:tool" element={<CalmTool />} />
              {SCREENS.map(({ path, Page }) => Page && <Route key={path} path={path} element={<Page />} />)}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </div>
          </div>
        </main>
        {/* A reply still being read can be stopped from any screen; the chat has its own button */}
        {voice && pathname !== '/chat' && <div className="stop-bar"><StopReading voice={voice} /></div>}
        {signedIn && <Dock />}
        {asking && (
          <ConfirmDialog title="Log out?" message={LOGOUT_MESSAGE} confirm="Log out"
            onConfirm={leave} onCancel={() => setAsking(false)} />
        )}
      </div>
    </>
  )
}
