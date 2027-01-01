// Whether a video player is open, so that other sound can make way for it. The
// YouTube frame does not say whether it is playing, so open counts as playing.
import { useSyncExternalStore } from 'react'

let open = 0
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
const change = (by: number) => {
  open += by
  listeners.forEach((listener) => listener())
}

/** For the player to call while it is shown. Returns what to call when it closes. */
export function videoOpened() {
  change(1)
  return () => change(-1)
}

export const useVideoOpen = () => useSyncExternalStore(subscribe, () => open > 0)
