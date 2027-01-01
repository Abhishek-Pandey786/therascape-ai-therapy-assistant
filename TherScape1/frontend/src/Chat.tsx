// The chat screen. The conversation itself lives in chatStore.ts.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react'
import { ErrorMessage } from './api'
import { EmojiPicker } from './EmojiPicker'
import type { Chat, Item } from './chatStore'
import { Companion } from './Companion'
import { ConfirmDialog } from './ConfirmDialog'
import { SendIcon } from './icons'
import { VideoCards, VideoPlayer, type Video } from './videos'
import type { Voice } from './voice'
import { ModeSwitch, StopReading, VoicePanel } from './VoiceControls'

/** The treatment notice, short enough to stay on screen under the chat. */
export const CHAT_DISCLAIMER =
  'Not a replacement for professional mental health treatment. In a crisis, contact a helpline.'

export const MOOD_EMOJI: Record<string, string> = {
  Happy: '😊', Sad: '😔', Anxious: '😰', Angry: '😠', Stressed: '😵', Depressed: '😞', Neutral: '🤖',
}

const CALLS = [['14416', 'Call Tele-MANAS 14416'], ['18008914416', 'Call 1-800-891-4416'], ['112', 'Call 112']]

/** Never animated: see .crisis in theme.css. */
export function CrisisBlock({ text }: { text: string }) {
  return (
    <div className="crisis" role="alert">
      <div className="crisis__text">
        {/* Paragraphs, so the gaps between them can be smaller than blank lines */}
        {text.split('\n\n').map((paragraph, i) => <p key={i}>{paragraph}</p>)}
      </div>
      <div className="crisis__calls">
        {CALLS.map(([number, label]) => (
          // Keeping focus in the message box stops the layout jumping under the finger
          <a key={number} href={`tel:${number}`} onMouseDown={(event) => event.preventDefault()}>{label}</a>
        ))}
      </div>
    </div>
  )
}

// Text is always put in as text, so nothing in a reply becomes HTML or a link
function Message({ item, onPlay }: { item: Item; onPlay: (video: Video) => void }) {
  if (item.kind === 'crisis') return <CrisisBlock text={item.text} />
  if (item.kind === 'error') return <ErrorMessage message={item.text} />
  const bubble = (
    <div className={`message message--${item.kind}`}>
      <p>
        <span className="visually-hidden">{item.kind === 'user' ? 'You: ' : 'TheraScape: '}</span>
        {item.text}
      </p>
      <time>{item.time}</time>
    </div>
  )
  if (item.kind === 'user') return bubble
  return (
    <div className={item.videos ? 'reply reply--videos' : 'reply'}>
      <Companion />
      <div className="reply__body">
        {bubble}
        {item.videos && <VideoCards videos={item.videos} label="Videos with this reply" onPlay={onPlay} />}
      </div>
    </div>
  )
}

function SessionTimer({ since }: { since: number }) {
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const seconds = since ? Math.max(0, Math.floor((now - since) / 1000)) : 0
  const two = (value: number) => String(value).padStart(2, '0')
  return (
    <span className="chat__timer" role="timer" aria-label="Session time">
      {two(Math.floor(seconds / 60))}:{two(seconds % 60)}
    </span>
  )
}

/** A drop-down in the chat header. It lies over the messages, so Escape, a
 *  press elsewhere or moving on with the keyboard puts it away. */
function HeadMenu({ className, children }: { className: string; children: ReactNode }) {
  const menu = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    const outside = (event: Event) => {
      const target = event.target as Element
      // Not for the video player, which opens from a card in the menu
      if (!menu.current!.contains(target) && !target.closest('dialog')) menu.current!.open = false
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    }
  }, [])

  return (
    <details ref={menu} className={className} name="chat-head"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !menu.current!.open) return
        menu.current!.open = false
        menu.current!.querySelector('summary')!.focus()
      }}>
      {children}
    </details>
  )
}

/** Follow the newest message, but hold a crisis block at its top. */
function useScroll(items: Item[], waiting: number, note: string) {
  const log = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const list = log.current!
    const root = document.documentElement
    const crisisLast = items.at(-1)?.kind === 'crisis'
    if (!crisisLast) root.removeAttribute('data-crowded')
    // The top of the list fades out under the header; a crisis block starts below that
    const fade = () => parseFloat(getComputedStyle(list).paddingTop) || 0
    const place = () => {
      const block = crisisLast ? [...list.querySelectorAll<HTMLElement>('.crisis')].at(-1) : undefined
      if (!block) {
        list.scrollTop = list.scrollHeight
        // Video cards can push their reply out of view: stop at its first line
        const reply = items.at(-1)?.videos && [...list.querySelectorAll('.reply--videos')].at(-1)
        if (reply) {
          const hidden = list.getBoundingClientRect().top + fade() - reply.getBoundingClientRect().top
          if (hidden > 0) list.scrollTop -= hidden
        }
        return
      }
      // Too tall for the space: what is above the messages steps aside
      if (block.offsetHeight > list.clientHeight - fade()) root.setAttribute('data-crowded', '')
      // A message about the microphone is at the end: show it, and the call buttons above it
      if (note) {
        list.scrollTop = list.scrollHeight
        return
      }
      list.scrollTop += block.getBoundingClientRect().top - list.getBoundingClientRect().top - fade()
    }
    place()
    // A reply that still does not fit when it arrives closes the keyboard, once.
    // Opening it again is left alone, with the numbers at the top
    const block = crisisLast ? [...list.querySelectorAll<HTMLElement>('.crisis')].at(-1) : undefined
    if (block && waiting === 0 && root.hasAttribute('data-typing') && block.offsetHeight > list.clientHeight - fade()) {
      ;(document.activeElement as HTMLElement | null)?.blur()
    }
    // Again when the space changes, as when a phone keyboard opens
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(place)
    observer.observe(list)
    return () => observer.disconnect()
  }, [items, waiting, note])

  useEffect(() => () => document.documentElement.removeAttribute('data-crowded'), [])

  return log
}

export function ChatScreen({ chat, voice }: { chat: Chat; voice: Voice }) {
  const { items, waiting, status, mood, moods, asking } = useSyncExternalStore(chat.subscribe, chat.get)
  const spoken = useSyncExternalStore(voice.subscribe, voice.get)
  const [draft, setDraft] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const log = useScroll(items, waiting, spoken.error)
  const [playing, setPlaying] = useState<Video | null>(null)
  // No list of suggestions once a conversation has had a crisis reply
  const recommended = items.some((item) => item.kind === 'crisis')
    ? undefined
    : items.findLast((item) => item.videos)?.videos?.slice(0, 3)

  useEffect(() => {
    chat.open()
  }, [chat])

  // A crisis reply must not arrive hidden behind the player or an open menu
  const crisisLast = items.at(-1)?.kind === 'crisis'
  useEffect(() => {
    if (!crisisLast) return
    setPlaying(null)
    log.current!.parentElement!.querySelectorAll('details').forEach((menu) => { menu.open = false })
  }, [crisisLast, items, log])

  function send(event: FormEvent) {
    event.preventDefault()
    const message = draft.trim()
    if (!message) return
    setDraft('')
    chat.send(message)
  }

  return (
    <section className="chat">
      <h1 className="visually-hidden">Chat</h1>

      <div className="chat__head">
        <p className="chat__status" role="status">{status}</p>
        <SessionTimer since={chat.startedAt()} />
        <HeadMenu className="chat__mood">
          <summary>Mood (keyword-based): <strong>{MOOD_EMOJI[mood]} {mood}</strong></summary>
          <div className="chat__moods">
            <h2>Recent Mood Pattern</h2>
            {moods.length === 0 ? <p>Nothing yet.</p> : (
              <ol>
                {moods.map((entry, i) => (
                  <li key={i}>{MOOD_EMOJI[entry.emotion]} <span>{entry.emotion}</span> <time>{entry.time}</time></li>
                ))}
              </ol>
            )}
          </div>
        </HeadMenu>
        {recommended && (
          <HeadMenu className="chat__videos">
            <summary>Videos ({recommended.length})</summary>
            <div className="chat__moods">
              <h2>Recommended Videos</h2>
              <VideoCards videos={recommended} label="Recommended videos" onPlay={setPlaying} />
            </div>
          </HeadMenu>
        )}
        <ModeSwitch voice={voice} mode={spoken.mode} />
      </div>

      <div className="chat__log" ref={log} role="log" aria-label="Conversation" tabIndex={0}>
        {items.map((item) => <Message key={item.id} item={item} onPlay={setPlaying} />)}
        {waiting > 0 && (
          <div className="typing" aria-label="TheraScape is typing" role="img">
            <span /><span /><span />
          </div>
        )}
        {/* In the conversation, where it cannot squeeze the messages off a small screen */}
        {spoken.error && <ErrorMessage message={spoken.error} />}
      </div>

      {spoken.mode === 'voice' ? <VoicePanel voice={voice} state={spoken} waiting={waiting} /> : (
        <form className="composer" onSubmit={send}>
          <EmojiPicker input={input} onInsert={setDraft} shut={crisisLast} />
          <input ref={input} aria-label="Your message" placeholder="Type your message here..." autoComplete="off"
            enterKeyHint="send" value={draft} onChange={(event) => setDraft(event.target.value)} />
          <StopReading voice={voice} />
          {/* Not taking focus keeps a phone keyboard open after sending */}
          <button type="submit" aria-label="Send" onMouseDown={(event) => event.preventDefault()}>
            <SendIcon />
          </button>
        </form>
      )}

      <p className="chat__disclaimer">{CHAT_DISCLAIMER}</p>

      {playing && <VideoPlayer video={playing} onClose={() => setPlaying(null)} />}

      {asking && (
        <ConfirmDialog title="Welcome back!" safeIsMain cancel="Continue Chat" confirm="Start Fresh"
          message="We found a previous conversation from your last session. Start Fresh permanently deletes it."
          onCancel={chat.continueChat} onConfirm={chat.startFresh} />
      )}
    </section>
  )
}
