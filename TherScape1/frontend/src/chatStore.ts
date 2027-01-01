// The conversation, kept outside the chat screen so that looking at Help and
// coming back loses nothing. It behaves as the earlier chat page did. Which messages
// are a crisis is decided by Flask; nothing here reads what a message says.
import type { Video } from './videos'

export type Item = {
  id: number
  kind: 'user' | 'bot' | 'crisis' | 'error'
  text: string
  time: string
  videos?: Video[] // only on a live reply Flask attached them to; history has none
}
export type Mood = { emotion: string; time: string }

export type ChatState = {
  items: Item[]
  waiting: number // replies on their way
  status: string
  mood: string // of the latest message: a label, 'Analyzing...' or '-'
  moods: Mood[] // newest first, five at most
  asking: boolean // "Continue or Start Fresh?"
}

export const READY_STATUS = 'Ready to help you feel better'
export const BUSY_STATUS = 'Processing your message...'
export const NOT_PROCESSED =
  "I apologize, but I'm having trouble processing your message right now. Please try again in a moment."
export const NOT_REACHED = "I apologize, but I'm experiencing technical difficulties. Please try again later."
export const NOT_CLEARED = 'Your previous conversation could not be cleared.'
export const CHECK_INS = [
  'Just checking in—how are you feeling right now? Would you like to take a short break or continue?',
  "Remember, it's okay to pause and take a breath. How are you doing so far?",
  "If you need a moment, that's perfectly fine. Would you like to share how you're feeling at this point?",
]

export function greeting(mode: 'demo' | 'user', name: string) {
  return mode === 'demo'
    ? `Hello ${name}! Welcome to TheraScape demo mode. I'm your AI therapy assistant. Note: This is a demo session and your conversation won't be saved. How are you feeling today?`
    : `Hello ${name}, I'm TheraScape, your AI therapy assistant. How are you feeling today?`
}

function timeOfDay(hour: number) {
  if (hour < 12) return 'Good morning! Ready to start your day positively?'
  if (hour < 17) return 'Good afternoon! How are you feeling today?'
  return "Good evening! Let's unwind and reflect together."
}

const clock = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

async function getJson(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${response.status}`)
  return response.json()
}

type Saved = { sender: 'user' | 'bot'; content: string; crisis?: boolean; emotion?: string }

export type Chat = ReturnType<typeof createChat>

export function createChat(mode: 'demo' | 'user', name: string) {
  let state: ChatState = {
    items: [],
    waiting: 0,
    status: timeOfDay(new Date().getHours()),
    mood: '-',
    moods: [],
    asking: false,
  }
  let nextId = 0
  let sent = 0 // messages from the user, for the check-in
  let startedAt = 0
  const listeners = new Set<() => void>()
  // Told of each answer to a message as it arrives: not of history or check-ins
  const replyListeners = new Set<(reply: Item) => void>()

  function set(change: Partial<ChatState>) {
    state = { ...state, ...change }
    listeners.forEach((listener) => listener())
  }
  const item = (kind: Item['kind'], text: string): Item => ({ id: nextId++, kind, text, time: clock() })
  const add = (kind: Item['kind'], text: string, videos?: Video[]) => {
    const added: Item = { ...item(kind, text), ...(videos?.length ? { videos } : {}) }
    set({ items: [...state.items, added] })
    return added
  }
  const answer = (kind: Item['kind'], text: string, videos?: Video[]) => {
    const added = add(kind, text, videos)
    replyListeners.forEach((listener) => listener(added))
  }

  const greet = () => set({ items: [item('bot', greeting(mode, name)), ...state.items] })

  /** Put the saved conversation first. Returns how many messages it had. */
  async function restore() {
    try {
      const data = await getJson('/get_conversation_history')
      const saved: Saved[] = data.success ? data.conversation : []
      const restored = saved.map(({ sender, content, crisis }) =>
        item(sender === 'user' ? 'user' : crisis ? 'crisis' : 'bot', content))
      sent += saved.filter((message) => message.sender === 'user').length
      set({ items: [...restored, ...state.items] })
      // The header shows the last reply's mood again, but not after a crisis,
      // and never over that of a message sent in the meantime
      const last = saved.filter((message) => message.sender === 'bot').at(-1)
      if (last?.emotion && !last.crisis && state.mood === '-') set({ mood: last.emotion })
      return restored.length
    } catch {
      return 0 // carry on without it
    }
  }

  const restoreOrGreet = async () => {
    if (!(await restore())) greet()
  }

  return {
    get: () => state,
    startedAt: () => startedAt,

    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },

    onReply(listener: (reply: Item) => void) {
      replyListeners.add(listener)
      return () => {
        replyListeners.delete(listener)
      }
    },

    /** When the chat screen is first shown. */
    async open() {
      if (startedAt) return
      startedAt = Date.now()
      // A demo is never asked: it just shows what this session already has
      if (mode === 'demo') return restoreOrGreet()
      try {
        const data = await getJson('/check_previous_conversation')
        if (data.success && data.has_previous_conversation) set({ asking: true })
        else greet()
      } catch {
        await restoreOrGreet()
      }
    },

    async continueChat() {
      set({ asking: false })
      await restore()
    },

    async startFresh() {
      set({ asking: false })
      let cleared = false
      try {
        const response = await fetch('/clear_conversation', { method: 'POST' })
        cleared = response.ok && (await response.json()).success
      } catch {
        // reported below
      }
      if (cleared) sent = 0
      else add('error', NOT_CLEARED)
      greet()
    },

    async send(message: string) {
      add('user', message)
      sent += 1
      set({ waiting: state.waiting + 1, status: BUSY_STATUS, mood: 'Analyzing...' })
      const answered = () => set({ waiting: state.waiting - 1, status: READY_STATUS })
      try {
        // A short, human-like pause
        await new Promise((resolve) => setTimeout(resolve, 1000 + Math.random() * 1000))
        const response = await fetch('/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message, voice_mode: false }),
        })
        const data = await response.json()
        answered()
        if (data.success && data.crisis) {
          // No check-in and no mood entry after a crisis
          answer('crisis', data.response)
          set({ mood: '-' })
        } else if (data.success) {
          answer('bot', data.response, data.videos)
          if (sent % 6 === 0) add('bot', CHECK_INS[Math.floor(Math.random() * CHECK_INS.length)])
          set(data.emotion
            ? { mood: data.emotion, moods: [{ emotion: data.emotion, time: clock() }, ...state.moods].slice(0, 5) }
            : { mood: '-' })
        } else {
          answer('error', NOT_PROCESSED)
          set({ mood: '-' })
        }
      } catch {
        answered()
        answer('error', NOT_REACHED)
        set({ mood: '-' })
      }
    },
  }
}
