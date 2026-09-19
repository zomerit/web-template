/**
 * Merge `maximum-scale=1` into a `<meta name="viewport">` content string, keeping its other keys
 * and dropping any `user-scalable` setting — the page must stay pinch-zoomable.
 */
export function preventFocusZoomContent(content: string): string {
  const entries = new Map(
    content
      .split(',')
      .map((part) => part.split('=').map((s) => s.trim()))
      .filter(([key]) => key)
      .map(([key, value]) => [key, value ?? ''] as [string, string])
  )
  entries.delete('user-scalable')
  entries.set('maximum-scale', '1')
  return [...entries].map(([key, value]) => (value ? `${key}=${value}` : key)).join(', ')
}

/** iPhone/iPad WebKit — including iPadOS, which reports itself as a Mac with touch. */
function isAppleTouchDevice(): boolean {
  if (typeof navigator === 'undefined') return false
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}

/**
 * Stop iOS zooming the page when an input under 16px takes focus, without taking pinch zoom away.
 *
 * iOS honours `maximum-scale=1` only for that automatic focus zoom — the user can still pinch
 * (WCAG 1.4.4 needs that: text must be enlargeable). Android does honour it for pinch, and never
 * auto-zooms on focus anyway, so the viewport is left alone there. Double-tap zoom is off via
 * `touch-action: manipulation` in base.css; the app also follows the device's text size
 * (TextScaleContext).
 */
export function installAppViewport(): void {
  if (typeof document === 'undefined' || !isAppleTouchDevice()) return
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]')
  if (meta) meta.content = preventFocusZoomContent(meta.content)
  installActiveStateOnTouch()
}

/**
 * Make `:active` fire on touch, so a pressed control paints *while the finger is down* rather
 * than after it lifts.
 *
 * WebKit only tracks the active state for touches once the document has a touch listener; with
 * none, every `active:` class in the app waits for the tap to complete, which is exactly the
 * lag that makes a web app feel less responsive than a native one under the same finger. An
 * empty passive listener is the whole fix — it changes no behaviour and blocks no scrolling.
 */
function installActiveStateOnTouch(): void {
  document.addEventListener('touchstart', () => {}, { passive: true })
}
