// A yes-or-no question over the page.
import { Modal } from './Modal'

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
  return (
    <Modal onDismiss={onCancel} className="dialog" aria-labelledby="dialog-title" aria-describedby="dialog-message">
      <h2 id="dialog-title">{title}</h2>
      <p id="dialog-message">{message}</p>
      <div className="dialog__buttons">
        <button type="button" className={safeIsMain ? 'button' : 'button button--quiet'} onClick={onCancel}>{cancel}</button>
        <button type="button" className={safeIsMain ? 'button button--quiet' : 'button'} onClick={onConfirm}>{confirm}</button>
      </div>
    </Modal>
  )
}
