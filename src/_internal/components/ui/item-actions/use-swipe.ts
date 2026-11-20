import { useEffect, useRef, useState } from 'react'
import type { MouseEvent, PointerEvent, RefObject } from 'react'

/** Width of one swipe button — iOS's ~74pt, rounded to the 4px grid. */
export const SWIPE_BUTTON_WIDTH = 72
/** Space before each swipe button: between the row and the first, and between buttons. */
export const SWIPE_GAP = 8

// Movement before the gesture picks an axis — under the long press's 10px drift tolerance.
const AXIS_SLOP = 8
// Past the open position the row follows at a fifth of the finger's speed.
const RUBBER_BAND = 0.2

type Gesture = { x0: number; y0: number; base: number; axis: 'x' | 'y' | null }

/**
 * Swipe-to-reveal for one row, as on iOS: `offset` is how far the row has slid toward its start
 * (always `<= 0`) — left in a left-to-right app, right in a right-to-left one (RFC 0151 §4.1),
 * where the actions sit at the other end. Touch and pen only — a mouse drag is a text selection. A right swipe on a closed row is
 * left to the browser (the back gesture, a carousel). The row snaps open at half the actions'
 * width and never runs an action on its own: the user taps a revealed button. A tap on the row, a
 * touch anywhere else, or a scroll closes it.
 */
export function useSwipe(rootRef: RefObject<HTMLElement | null>, width: number, direction: 'ltr' | 'rtl' = 'ltr') {
  const [offset, setOffset] = useState(0)
  const [dragging, setDragging] = useState(false)
  const gesture = useRef<Gesture | null>(null)
  const swiped = useRef(false)

  const close = () => setOffset(0)

  // An open row closes when the user moves on: a touch outside it, or any scroll.
  useEffect(() => {
    if (offset === 0 || dragging) return
    const onPointerDown = (e: globalThis.PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOffset(0)
    }
    // Only a scroll that moves this row — some other scroller on the page (a carousel, a log
    // following its tail) must not snap it shut under the finger reaching for a button.
    const onScroll = (e: Event) => {
      const row = rootRef.current
      if (row && (e.target === document || (e.target instanceof Node && e.target.contains(row)))) setOffset(0)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [offset, dragging, rootRef])

  const settle = () => {
    const g = gesture.current
    gesture.current = null
    if (g?.axis !== 'x') return
    swiped.current = true
    setDragging(false)
    setOffset((o) => (o < -width / 2 ? -width : 0))
  }

  const handlers = {
    onPointerDown: (e: PointerEvent) => {
      // A swipe that ended without a click must not eat the next tap.
      swiped.current = false
      if (e.pointerType === 'mouse' || !e.isPrimary) return
      gesture.current = { x0: e.clientX, y0: e.clientY, base: offset, axis: null }
    },
    onPointerMove: (e: PointerEvent) => {
      const g = gesture.current
      if (!g) return
      // Measured toward the row's start: a right-to-left row reveals on a swipe to the right.
      const dx = (e.clientX - g.x0) * (direction === 'rtl' ? -1 : 1)
      const dy = e.clientY - g.y0
      if (!g.axis) {
        if (Math.hypot(dx, dy) < AXIS_SLOP) return
        g.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
        // Vertical: the list is scrolling (`touch-action: pan-y` hands it to the browser). Right,
        // on a closed row: there is nothing to reveal that way.
        if (g.axis === 'y' || (g.base === 0 && dx > 0)) return void (gesture.current = null)
        ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
        setDragging(true)
      }
      let next = Math.min(g.base + dx, 0)
      if (next < -width) next = -width + (next + width) * RUBBER_BAND
      setOffset(next)
    },
    onPointerUp: settle,
    onPointerCancel: settle,
    onClickCapture: (e: MouseEvent) => {
      const endsSwipe = swiped.current
      swiped.current = false
      const onRow = offset !== 0 && !(e.target as Element).closest('[data-part="swipe-actions"]')
      if (!endsSwipe && !onRow) return
      // Neither the click that ends a swipe nor a tap on an open row opens the row; the tap closes it.
      e.preventDefault()
      e.stopPropagation()
      if (!endsSwipe) close()
    },
  }

  return { offset, dragging, close, handlers }
}
