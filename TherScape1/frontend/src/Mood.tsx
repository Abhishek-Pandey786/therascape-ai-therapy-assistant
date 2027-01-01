// The Mood page: what was noticed in this conversation, and what an account has saved.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ErrorMessage, UNREACHABLE } from './api'
import { CrisisBlock, MOOD_EMOJI } from './Chat'
import type { Chat } from './chatStore'
import { MoodChart } from './MoodChart'

export const GUESS_NOTE =
  'Mood labels are guesses from keywords in what you write. They are not an assessment of how you are.'
export const NO_CONVERSATION = 'No mood yet. Send a message in Chat and it will show up here.'
export const NO_SAVED = 'Nothing saved yet. A chat message or a check-in will appear here.'
export const NO_TREND = 'No check-ins yet. Your first one will start the chart.'

// Chat labels as evenly spaced levels. Display only: Flask stores the old
// chart's scores (2, 3, 4, 6 and 9), listed here lowest first
const CHAT_SCORES = [2, 3, 4, 6, 9]
const CHAT_TICKS = ['Angry, low', 'Sad', 'Anxious, stressed', 'Neutral', 'Happy']
  .map((label, i) => ({ value: i + 1, label }))
/** Neutral for a score that is not one of them, as Flask does. */
const level = (score: number) => (CHAT_SCORES.indexOf(score) + 1 || CHAT_SCORES.indexOf(6) + 1)
const INTENSITY_TICKS = [1, 5, 10].map((value) => ({ value, label: String(value) }))

type Noticed = { emotion: string; score: number; date: string; at?: string }
type Saved = { mood: string; intensity: number | null; source: string; createdAt: string }
type Loaded<T> = { data?: T; error?: string }

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)
const emoji = (mood: string) => MOOD_EMOJI[capital(mood)] ?? '🙂'
const clock = (when: Date) => when.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
const day = (when: Date) => when.toLocaleDateString([], { day: 'numeric', month: 'short' })
const full = (when: Date) => `${day(when)}, ${clock(when)}`
/** Entries noted before times were recorded only have a day name. */
const noticedAt = (entry: Noticed) => (entry.at ? full(new Date(entry.at)) : 'Earlier')

async function load<T>(url: string, pick: (body: Record<string, unknown>) => T): Promise<Loaded<T>> {
  try {
    const response = await fetch(url)
    const body = await response.json()
    if (!body.success) return { error: body.message || 'This could not be loaded. Please try again.' }
    return { data: pick(body) }
  } catch {
    return { error: UNREACHABLE }
  }
}

function Latest({ mood, detail }: { mood: string; detail: string }) {
  return (
    <p className="mood__latest">
      <span aria-hidden="true">{emoji(mood)}</span>
      <strong>{capital(mood)}</strong>
      <small>{detail}</small>
    </p>
  )
}

function ThisConversation({ chat }: { chat: Chat }) {
  const { items, waiting } = useSyncExternalStore(chat.subscribe, chat.get)
  const [noticed, setNoticed] = useState<Loaded<Noticed[]>>({})
  // Flask adds nothing after a crisis, so an earlier mood must not pose as current
  const crisisLast = items.at(-1)?.kind === 'crisis'

  // Again as replies arrive
  useEffect(() => {
    let current = true
    load('/get_mood_data', (body) => body.mood_data as Noticed[]).then((result) => {
      if (current) setNoticed(result)
    })
    return () => {
      current = false
    }
  }, [items.length])

  if (noticed.error) return <ErrorMessage message={noticed.error} />
  if (!noticed.data) return <p className="muted">Loading…</p>
  const entries = noticed.data
  const latest = entries.at(-1)

  return (
    <>
      <div className="mood__pair">
        <section className="card">
          <h3>Current mood</h3>
          {waiting > 0 ? <p>Analyzing...</p>
            : crisisLast ? <p>None is noted for your last message.</p>
            : latest ? <Latest mood={latest.emotion} detail={noticedAt(latest)} />
            : <p>{NO_CONVERSATION} <Link to="/chat">Open Chat</Link></p>}
        </section>
        <section className="card">
          <h3>Last 5</h3>
          {latest ? (
            <ol className="mood__list">
              {entries.slice(-5).reverse().map((entry, i) => (
                <li key={i}>
                  <span aria-hidden="true">{emoji(entry.emotion)}</span> {entry.emotion} <time>{noticedAt(entry)}</time>
                </li>
              ))}
            </ol>
          ) : <p>Nothing yet.</p>}
        </section>
      </div>
      <section className="card">
        <h3>Conversation chart</h3>
        {latest ? (
          <MoodChart name="Moods in this conversation" ticks={CHAT_TICKS} columns={['When', 'Mood']}
            points={entries.map((entry) => ({
              value: level(entry.score),
              axis: entry.at ? [clock(new Date(entry.at)), day(new Date(entry.at))] : ['Earlier'],
              when: noticedAt(entry),
              text: entry.emotion,
            }))} />
        ) : <p>The chart starts with your first message.</p>}
      </section>
    </>
  )
}

function CheckIn({ onSaved, onCrisis }: { onSaved: () => void; onCrisis: (reply: string) => void }) {
  const [text, setText] = useState('')
  const [intensity, setIntensity] = useState(5)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')

  async function save(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setDone('')
    if (!text.trim()) return setError('Please describe how you are feeling.')
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/analyze-mood', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, intensity, preferences: {} }),
      })
      const data = await response.json()
      if (data.crisis) {
        setText('')
        ;(document.activeElement as HTMLElement | null)?.blur() // closes a phone keyboard
        onCrisis(data.response)
      } else if (data.success && data.saved) {
        setText('')
        setIntensity(5)
        setDone(`Check-in saved: ${capital(data.mood.primaryMood.toLowerCase())}, ${intensity} out of 10.`)
        onSaved()
      } else {
        setError(data.message || 'Your check-in could not be saved. Please try again.')
      }
    } catch {
      setError(UNREACHABLE)
    }
    setBusy(false)
  }

  return (
    <section className="card">
      <h3>Check-in</h3>
      <form className="mood__form" onSubmit={save} noValidate>
        <label>
          How are you feeling right now?
          <textarea rows={3} maxLength={1000} value={text} onChange={(event) => setText(event.target.value)} />
        </label>
        <label>
          <span>Intensity: <output>{intensity}</output> out of 10</span>
          <input type="range" min="1" max="10" value={intensity} aria-valuetext={`${intensity} out of 10`}
            onChange={(event) => setIntensity(Number(event.target.value))} />
        </label>
        <p className="muted">Only the mood label and the intensity are saved, not your words.</p>
        {error && <ErrorMessage message={error} />}
        <button type="submit" className="button" aria-disabled={busy}>{busy ? 'Saving…' : 'Save check-in'}</button>
        <p role="status">{done}</p>
      </form>
    </section>
  )
}

function SavedHistory({ onCrisis }: { onCrisis: (reply: string) => void }) {
  const [history, setHistory] = useState<Loaded<Saved[]>>({})
  const [goals, setGoals] = useState<Loaded<string[]>>({})

  const refresh = useCallback(async () => {
    const [saved, suggested] = await Promise.all([
      load('/api/mood-history', (body) => body.history as Saved[]),
      load('/api/therapeutic-goals', (body) => body.goals as string[]),
    ])
    setHistory(saved)
    setGoals(suggested)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const latest = history.data?.[0]
  // Chat entries have no intensity, so only check-ins are charted
  const rated = (history.data ?? []).filter((entry) => entry.intensity != null).slice(0, 7).reverse()

  return (
    <>
      {history.error && <ErrorMessage message={history.error} />}
      {history.data && (
        <section className="card">
          <h3>Latest mood</h3>
          {latest ? (
            <Latest mood={latest.mood} detail={`${latest.intensity != null
              ? `Intensity ${latest.intensity} out of 10` : 'From chat'} · ${full(new Date(latest.createdAt))}`} />
          ) : <p>{NO_SAVED}</p>}
        </section>
      )}
      <CheckIn onSaved={refresh} onCrisis={onCrisis} />
      {history.data && (
        <section className="card">
          <h3>Check-in trend</h3>
          {rated.length ? (
            <MoodChart name="Intensity of your recent check-ins" ticks={INTENSITY_TICKS} showValues
              columns={['When', 'Check-in']}
              points={rated.map((entry) => {
                const when = new Date(entry.createdAt)
                return {
                  value: entry.intensity!,
                  axis: [clock(when), day(when)],
                  when: full(when),
                  text: `${capital(entry.mood)}, ${entry.intensity} out of 10`,
                }
              })} />
          ) : <p>{NO_TREND}</p>}
        </section>
      )}
      {history.data && (
        <section className="card">
          <h3>Suggestions you could try</h3>
          {goals.error && <ErrorMessage message={goals.error} />}
          {goals.data && <ul>{goals.data.map((goal) => <li key={goal}>{goal}</li>)}</ul>}
        </section>
      )}
      {!history.data && !history.error && <p className="muted">Loading…</p>}
    </>
  )
}

export function MoodScreen({ chat, mode }: { chat: Chat; mode: 'demo' | 'user' }) {
  const [view, setView] = useState<'now' | 'saved'>('now')
  // An object, so that the same reply arriving again is shown again
  const [crisis, setCrisis] = useState<{ text: string } | null>(null)
  const arrived = useRef<HTMLDivElement>(null)
  // Brought into view, with the keyboard's place there: the call buttons are next
  useEffect(() => {
    arrived.current?.scrollIntoView?.({ block: 'nearest' })
    arrived.current?.focus({ preventScroll: true })
  }, [crisis])
  const shown = mode === 'user' ? view : 'now'

  return (
    <div className="mood">
      <section className="card">
        <h1>Mood</h1>
        <p>{GUESS_NOTE}</p>
        {mode === 'user' ? (
          <div className="mood__views" role="group" aria-label="Which moods">
            {(['now', 'saved'] as const).map((option) => (
              <button key={option} type="button" aria-pressed={shown === option} onClick={() => setView(option)}>
                {option === 'now' ? 'This conversation' : 'Saved history'}
              </button>
            ))}
          </div>
        ) : <p className="muted">In the demo nothing is saved, so only this conversation is shown.</p>}
      </section>

      {crisis && (
        <div ref={arrived} tabIndex={-1}>
          <CrisisBlock text={crisis.text} />
        </div>
      )}

      <h2 className="mood__heading">{shown === 'now' ? 'This conversation' : 'Saved history'}</h2>
      {shown === 'now' ? <ThisConversation chat={chat} /> : <SavedHistory onCrisis={(text) => setCrisis({ text })} />}
    </div>
  )
}
