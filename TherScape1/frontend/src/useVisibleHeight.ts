// Phone keyboards cover the page without resizing it (always on iOS), so size
// the app to what can actually be seen, and mark when someone is typing there.
import { useEffect } from 'react'

export function useVisibleHeight() {
  useEffect(() => {
    const root = document.documentElement
    const view = window.visualViewport

    function update() {
      // While pinch-zoomed, leave the layout alone
      const fits = view && view.scale === 1
      if (fits) root.style.setProperty('--app-height', `${view.height}px`)
      else root.style.removeProperty('--app-height')

      const height = fits ? view.height : window.innerHeight
      const typing = !!document.activeElement?.matches('.composer input')
      const touch = !!window.matchMedia?.('(pointer: coarse)').matches
      root.toggleAttribute('data-typing', typing && (height < 520 || (touch && height < 700)))
      // iOS scrolls the page to show the field; the app already fits above the keyboard
      if (fits && view.offsetTop) window.scrollTo(0, 0)
    }

    update()
    const events: [EventTarget | null | undefined, string][] =
      [[view, 'resize'], [view, 'scroll'], [window, 'resize'], [document, 'focusin'], [document, 'focusout']]
    events.forEach(([target, name]) => target?.addEventListener(name, update))
    return () => {
      events.forEach(([target, name]) => target?.removeEventListener(name, update))
      root.removeAttribute('data-typing')
      root.style.removeProperty('--app-height')
    }
  }, [])
}
