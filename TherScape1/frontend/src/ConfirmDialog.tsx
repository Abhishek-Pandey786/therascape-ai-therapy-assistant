// A yes-or-no question over the page. The browser's <dialog> keeps focus and
// screen readers inside it while it is open.
import { useEffect, useRef } from 'react'

type Props = {
  title: string
  message: string
  confirm: string
  cancel?: string // the safe choice: focused first, and what Escape does
  safeIsMain?: boolean // show the safe choice as the main button
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({ title, message, confirm, cancel = 'Cancel', safeIsMain, onConfirm, onCancel }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const box = dialog.current!
    const opener = document.activeElement as HTMLElement | null
    if (!box.open) box.showModal() // focuses the first button, the safe one
    return () => {
      box.close()
      opener?.focus()
    }
  }, [])

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="dialog-title" aria-describedby="dialog-message"
      // Escape
      onCancel={(event) => {
        event.preventDefault()
        onCancel()
      }}
      // In case the browser closes it anyway; a late event after reopening is ignored
      onClose={() => {
        if (!dialog.current?.open) onCancel()
      }}>
      <h2 id="dialog-title">{title}</h2>
      <p id="dialog-message">{message}</p>
      <div className="dialog__buttons">
        <button type="button" className={safeIsMain ? 'button' : 'button button--quiet'} onClick={onCancel}>{cancel}</button>
        <button type="button" className={safeIsMain ? 'button button--quiet' : 'button'} onClick={onConfirm}>{confirm}</button>
      </div>
    </dialog>
  )
}
