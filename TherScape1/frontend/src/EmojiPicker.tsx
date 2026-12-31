// The old chat's eight faces, put where the cursor is.
import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react'

export const EMOJI = [
  ['😊', 'Smiling'], ['😢', 'Crying'], ['😡', 'Angry'], ['😰', 'Anxious'],
  ['😴', 'Sleepy'], ['😌', 'Relieved'], ['🤗', 'Hugging'], ['😔', 'Sad'],
]
const COLUMNS = 4
const MOVES: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: COLUMNS, ArrowUp: -COLUMNS }

export function EmojiPicker({ input, onInsert, shut }: {
  shut: boolean // a crisis reply has arrived: the faces must not cover it
  input: RefObject<HTMLInputElement | null>
  onInsert: (value: string) => void
}) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLSpanElement>(null)
  const caret = useRef<number | null>(null) // where to leave the cursor, once the text is in
  const keyboard = useRef(false)
  const faces = () => [...box.current!.querySelectorAll<HTMLButtonElement>('.emoji__grid button')]

  useEffect(() => {
    if (shut) setOpen(false)
  }, [shut])

  useEffect(() => {
    if (!open) return
    if (keyboard.current) faces()[0].focus()
    const outside = (event: Event) => {
      if (!box.current!.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    }
  }, [open])

  useEffect(() => {
    if (caret.current === null) return
    input.current?.focus()
    input.current?.setSelectionRange(caret.current, caret.current)
    caret.current = null
  })

  function insert(emoji: string) {
    const field = input.current!
    const start = field.selectionStart ?? field.value.length
    const end = field.selectionEnd ?? start
    caret.current = start + emoji.length
    onInsert(field.value.slice(0, start) + emoji + field.value.slice(end))
    setOpen(false)
  }

  function keys(event: KeyboardEvent) {
    if (!open) return
    if (event.key === 'Escape') {
      setOpen(false)
      box.current!.querySelector('button')!.focus()
      return
    }
    const at = faces().indexOf(event.target as HTMLButtonElement)
    if (at < 0 || !(event.key in MOVES)) return
    event.preventDefault()
    faces()[(at + MOVES[event.key] + EMOJI.length) % EMOJI.length].focus()
  }

  return (
    <span className="emoji" ref={box} onKeyDown={keys}>
      <button type="button" className="emoji__open" aria-label="Add an emoji" aria-expanded={open}
        // Leaves a phone keyboard as it is
        onMouseDown={(event) => event.preventDefault()}
        onClick={(event) => {
          keyboard.current = event.detail === 0
          setOpen(!open)
        }}>
        <span aria-hidden="true">🙂</span>
      </button>
      {open && (
        <span className="emoji__grid" role="group" aria-label="Emoji">
          {EMOJI.map(([emoji, name]) => (
            <button key={name} type="button" aria-label={name} title={name}
              onMouseDown={(event) => event.preventDefault()} onClick={() => insert(emoji)}>
              {emoji}
            </button>
          ))}
        </span>
      )}
    </span>
  )
}
