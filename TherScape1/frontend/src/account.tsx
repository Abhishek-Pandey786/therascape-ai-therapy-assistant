// Welcome, register, login and demo.
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ErrorMessage, post } from './api'
import { DISCLAIMER } from './Helplines'

type SignedIn = { onSessionChange: () => Promise<void> }

/** One submission at a time, with the error from the last one. */
function useSubmit(send: (form: FormData) => Promise<void>) {
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    await send(new FormData(event.currentTarget))
    setBusy(false)
  }

  return { busy, submit }
}

// aria-disabled, not disabled: a disabled button would drop keyboard focus
function SubmitButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <button type="submit" className="button" aria-disabled={busy}>
      {busy ? 'Please wait…' : children}
    </button>
  )
}

export function Welcome() {
  return (
    <section className="card">
      <h1>Welcome to TheraScape</h1>
      <p>A demo of an AI chat companion for talking about how you feel.</p>
      {/* High up, so it is on screen on a phone without scrolling */}
      <p className="treatment-notice">{DISCLAIMER}</p>
      <ul>
        <li>Chat replies are written by an AI. It is not a therapist and can be wrong.</li>
        <li>Your messages are sent to an AI service, Groq, to write the replies.</li>
        <li>With an account, a mood label guessed from keywords is saved. The database stores no message text.</li>
        <li>Breathing, coping and mindfulness exercises.</li>
      </ul>
      <div className="actions">
        <Link className="button" to="/register">Create account</Link>
        <Link className="button button--quiet" to="/login">Log in</Link>
        <Link className="button button--quiet" to="/demo">Try the demo</Link>
      </div>
    </section>
  )
}

export function Register() {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const { busy, submit } = useSubmit(async (form) => {
    setError('')
    const email = String(form.get('email'))
    const failed = await post('/api/register', {
      name: form.get('name'),
      email,
      password: form.get('password'),
    })
    if (failed) setError(failed)
    else navigate('/login', { state: { email, registered: true } })
  })

  return (
    <section className="card">
      <h1>Create account</h1>
      <form onSubmit={submit}>
        <label>Name
          <input name="name" required maxLength={100} autoComplete="name" autoFocus />
        </label>
        <label>Email
          <input name="email" type="email" required maxLength={254} autoComplete="email" />
        </label>
        <label>Password (8 to 72 characters)
          <input name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
        </label>
        {error && <ErrorMessage message={error} />}
        <SubmitButton busy={busy}>Create account</SubmitButton>
      </form>
      <p>Already have an account? <Link to="/login">Log in</Link></p>
    </section>
  )
}

export function Login({ onSessionChange }: SignedIn) {
  const navigate = useNavigate()
  const { email = '', registered = false } = useLocation().state ?? {}
  const [error, setError] = useState('')
  const { busy, submit } = useSubmit(async (form) => {
    setError('')
    const failed = await post('/api/login', { email: form.get('email'), password: form.get('password') })
    // Also after a failure: the server ends any current session on a login attempt
    await onSessionChange()
    if (failed) setError(failed)
    else navigate('/chat')
  })

  return (
    <section className="card">
      <h1>Log in</h1>
      {registered && <p className="success" role="status">Account created. Log in to continue.</p>}
      <form onSubmit={submit}>
        <label>Email
          <input name="email" type="email" required autoComplete="email" defaultValue={email} autoFocus={!email} />
        </label>
        <label>Password
          <input name="password" type="password" required autoComplete="current-password" autoFocus={!!email} />
        </label>
        {error && <ErrorMessage message={error} />}
        <SubmitButton busy={busy}>Log in</SubmitButton>
      </form>
      <p>No account yet? <Link to="/register">Create one</Link> or <Link to="/demo">try the demo</Link>.</p>
    </section>
  )
}

const GENDERS = [['male', 'Male'], ['female', 'Female'], ['other', 'Other']]

export function Demo({ onSessionChange }: SignedIn) {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const { busy, submit } = useSubmit(async (form) => {
    setError('')
    const name = String(form.get('name')).trim()
    if (!name) {
      setError('Enter your name to continue.')
      return
    }
    const failed = await post('/api/start-demo', { name, gender: form.get('gender') ?? 'not-specified' })
    if (failed) {
      setError(failed)
      return
    }
    await onSessionChange()
    navigate('/chat')
  })

  return (
    <section className="card">
      <h1>Try the demo</h1>
      <p>No account needed. Nothing is saved to the database.</p>
      <form onSubmit={submit}>
        <label>Your name
          <input name="name" required maxLength={100} autoComplete="given-name" autoFocus />
        </label>
        <fieldset>
          <legend>Gender (optional)</legend>
          {GENDERS.map(([value, label]) => (
            <label key={value} className="choice">
              <input type="radio" name="gender" value={value} /> {label}
            </label>
          ))}
        </fieldset>
        {error && <ErrorMessage message={error} />}
        <SubmitButton busy={busy}>Start demo</SubmitButton>
      </form>
      <p>Want your moods saved? <Link to="/register">Create an account</Link></p>
    </section>
  )
}
