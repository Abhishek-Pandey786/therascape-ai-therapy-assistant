// A dialog over the page. The browser's <dialog> keeps focus and screen readers
// inside it while it is open; closing it gives focus back to what opened it.
import { useEffect, useRef, type DialogHTMLAttributes } from 'react'

type Props = DialogHTMLAttributes<HTMLDialogElement> & { onDismiss: () => void }

export function Modal({ onDismiss, children, ...rest }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const box = dialog.current!
    const opener = document.activeElement as HTMLElement | null
    if (!box.open) box.showModal() // focuses the first control in it
    return () => {
      box.close()
      opener?.focus()
    }
  }, [])

  return (
    <dialog ref={dialog} {...rest}
      // Escape
      onCancel={(event) => {
        event.preventDefault()
        onDismiss()
      }}
      // In case the browser closes it anyway; a late event after reopening is ignored
      onClose={() => {
        if (!dialog.current?.open) onDismiss()
      }}>
      {children}
    </dialog>
  )
}
