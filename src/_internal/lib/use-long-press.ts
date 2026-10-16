import { useEffect, useRef } from 'react'
import type { MouseEvent, PointerEvent } from 'react'
import { haptic } from './native-shell'

export interface LongPressOptions {
  /** How long the finger must rest before the press counts, in ms. Matches iOS/Android (~500ms). */
  delay?: number
  /** How far the finger may drift (px) before the press becomes a scroll and is abandoned. */
  moveTolerance?: number
  /**
   * The finger went down (`true`) or the press ended — lifted, drifted into a scroll, or fired
   * (`false`). For painting the pressed item while the finger rests on it.
   */
  onPressChange?: (pressing: boolean) => void
}

export interface LongPressHandlers {
  onPointerDown: (e: PointerEvent) => void
  onPointerMove: (e: PointerEvent) => void
  onPointerUp: () => void
  onPointerCancel: () => void
  onClickCapture: (e: MouseEvent) => void
  onContextMenu: (e: MouseEvent) => void
}

/**
 * Touch-and-hold on an element — the phone's stand-in for a right-click. Spread the handlers on
 * the element (or a `display: contents` wrapper around it). Fires for a finger or pen only: a
 * mouse has hover and right-click, and a held mouse button is a drag or a text selection.
 *
 * - A drift past `moveTolerance`, or the browser taking the gesture over for a scroll
 *   (`pointercancel`), abandons the press.
 * - The `click` that follows a long press is swallowed in the capture phase, so the row under the
 *   finger doesn't also open.
 * - Android's own long-press `contextmenu` (link/image menu) is suppressed while pressing.
 *   iOS's callout is CSS: put `[-webkit-touch-callout:none]` on the same element.
 */
export function useLongPress(
  onLongPress: () => void,
  { delay = 500, moveTolerance = 10, onPressChange }: LongPressOptions = {}
) {
  const callback = useRef(onLongPress)
  const pressChange = useRef(onPressChange)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const origin = useRef<{ x: number; y: number } | null>(null)
  const fired = useRef(false)

  const cancel = () => {
    clearTimeout(timer.current)
    if (origin.current) pressChange.current?.(false)
    origin.current = null
  }

  useEffect(() => {
    callback.current = onLongPress
    pressChange.current = onPressChange
  }, [onLongPress, onPressChange])
  useEffect(() => () => clearTimeout(timer.current), [])

  const handlers: LongPressHandlers = {
    onPointerDown: (e) => {
      // A long press that ended without a click (iOS often sends none) must not eat the next tap.
      fired.current = false
      if (e.pointerType === 'mouse' || !e.isPrimary) return
      cancel()
      origin.current = { x: e.clientX, y: e.clientY }
      pressChange.current?.(true)
      timer.current = setTimeout(() => {
        origin.current = null
        fired.current = true
        pressChange.current?.(false)
        haptic('medium') // RFC 0135 §6.2 — the press was recognised; a no-op outside the iOS app
        callback.current()
      }, delay)
    },
    onPointerMove: (e) => {
      if (!origin.current) return
      if (Math.hypot(e.clientX - origin.current.x, e.clientY - origin.current.y) > moveTolerance) cancel()
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onClickCapture: (e) => {
      if (!fired.current) return
      fired.current = false
      e.preventDefault()
      e.stopPropagation()
    },
    onContextMenu: (e) => {
      if (origin.current || fired.current) e.preventDefault()
    },
  }
  return handlers
}
