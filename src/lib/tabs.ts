import { flushSync } from 'react-dom'
import type { NavigateFunction } from 'react-router-dom'

let latest = 0

/** Slides from one tab to the next where the browser can. Elsewhere the page simply changes. */
export function slideTo(navigate: NavigateFunction, to: string, forward: boolean) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return navigate(to)
  const root = document.documentElement
  root.dataset.slide = forward ? 'forward' : 'back'
  const transition = document.startViewTransition(() => {
    // The new page must be on screen before the browser pictures it.
    flushSync(() => void navigate(to, { state: { slid: true } }))
    window.scrollTo(0, 0)
  })
  // A quick second tap must keep its own direction when the first slide ends.
  const mine = ++latest
  void transition.finished.finally(() => {
    if (mine === latest) delete root.dataset.slide
  })
}
