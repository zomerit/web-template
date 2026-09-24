import type { RefObject } from 'react'
import { getScrollParent } from './scroll-parent'

/**
 * Scrolls `el` into view (vertically, or horizontally inside `row`) and holds `jumping` true until
 * the scroll settles — `scrollend`, or 800ms where that event is missing — so a scroll-spy doesn't
 * walk the highlight through every section on the way.
 */
export function scrollToPanel(
  el: HTMLElement,
  behavior: ScrollBehavior,
  jumping: RefObject<boolean>,
  row?: HTMLElement | null
): void {
  const scroller: HTMLElement | Window = row ?? getScrollParent(el) ?? window
  jumping.current = true
  let timer = 0
  const done = () => {
    jumping.current = false
    window.clearTimeout(timer)
    scroller.removeEventListener('scrollend', done)
  }
  scroller.addEventListener('scrollend', done)
  timer = window.setTimeout(done, 800)
  if (row) row.scrollTo({ left: el.offsetLeft - row.offsetLeft, behavior })
  else el.scrollIntoView({ block: 'start', behavior })
}
