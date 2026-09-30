import { type RefObject, useLayoutEffect } from 'react'

/**
 * How far the content scrolls before a header's hairline is at full strength. There is nothing
 * to travel — the line only needs a nudge to say the content has moved under the header.
 */
export const HEADER_HAIRLINE_TRAVEL = 20

/**
 * The hairline every region header draws along its bottom edge: invisible at rest, fading in
 * once there *is* something scrolled under the header. Driven by `--header-progress` (0 → 1),
 * which the region writes on an element around both the header and its scroller.
 */
export const HEADER_HAIRLINE_STYLE = {
  borderBottomColor: 'color-mix(in srgb, var(--color-border) calc(var(--header-progress, 0) * 100%), transparent)',
} as const

/**
 * Drives `--header-progress` on `hostRef` from `viewport`'s scroll position — written straight
 * to the DOM, not held in state: it runs every scroll frame, and re-rendering a page (or a file
 * tree) 60 times a second to move one line's colour is what makes scrolling stutter.
 *
 * `viewport` is the element, not a ref, so a scroller that mounts later (content that loads, an
 * aside that opens) re-runs this — hand it over with a callback ref (`viewportRef={setViewport}`).
 */
export function useHeaderProgress(
  hostRef: RefObject<HTMLElement | null>,
  viewport: HTMLElement | null,
  travel = HEADER_HAIRLINE_TRAVEL
) {
  useLayoutEffect(() => {
    const host = hostRef.current
    if (!host) return
    if (!viewport) {
      host.style.setProperty('--header-progress', '0')
      return
    }
    const onScroll = () => {
      const p = Math.min(1, Math.max(0, viewport.scrollTop / travel))
      host.style.setProperty('--header-progress', p.toFixed(3))
    }
    onScroll()
    viewport.addEventListener('scroll', onScroll, { passive: true })
    return () => viewport.removeEventListener('scroll', onScroll)
  }, [hostRef, viewport, travel])
}
