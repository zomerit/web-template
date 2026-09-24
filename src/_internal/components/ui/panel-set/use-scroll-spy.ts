import { useEffect, useEffectEvent } from 'react'
import type { RefObject } from 'react'
import { getScrollParent } from './scroll-parent'

/**
 * How far down the scroller a section's top must pass to become current: a quarter of its height,
 * at most 120px — so a short section at the top of the view wins over the one below it.
 */
const LINE = 0.25
const LINE_MAX_PX = 120

/**
 * Calls `onActive(panelId)` as the reader scrolls: the last `[data-panel-section]` under `root`
 * whose top has passed the reading line, or the last section once the scroller is at its bottom
 * with that section in view. rAF-throttled, passive listener on the nearest scrolling ancestor
 * (window when none).
 * Silent while `paused.current`.
 */
export function useScrollSpy(
  root: RefObject<HTMLElement | null>,
  sectionIds: string[],
  onActive: (id: string) => void,
  paused: RefObject<boolean>
): void {
  const emit = useEffectEvent(onActive)
  const key = sectionIds.join('\n')

  useEffect(() => {
    const el = root.current
    if (!el) return
    const scroller = getScrollParent(el)
    const target: HTMLElement | Window = scroller ?? window
    let frame = 0

    const pick = () => {
      frame = 0
      if (paused.current) return
      const sections = Array.from(el.querySelectorAll<HTMLElement>('[data-panel-section]'))
      if (sections.length === 0) return
      const top = scroller ? scroller.getBoundingClientRect().top : 0
      const height = scroller ? scroller.clientHeight : window.innerHeight
      const atBottom = scroller
        ? scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2
        : window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2
      let current = sections[0]
      const last = sections[sections.length - 1]
      const scrolled = scroller ? scroller.scrollTop > 0 : window.scrollY > 0
      // A short last section can never reach the line; at the end of the scroll it is the current one.
      if (atBottom && scrolled && last.getBoundingClientRect().top < top + height) current = last
      else {
        const line = top + Math.min(height * LINE, LINE_MAX_PX)
        for (const section of sections) if (section.getBoundingClientRect().top <= line) current = section
      }
      const id = current.dataset.panelSection
      if (id) emit(id)
    }

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(pick)
    }
    target.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      target.removeEventListener('scroll', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [root, key, paused])
}
