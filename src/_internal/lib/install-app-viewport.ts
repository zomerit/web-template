const LOCKED_VIEWPORT = { 'maximum-scale': '1', 'user-scalable': 'no' }

/** Merge the zoom lock into an existing `<meta name="viewport">` content string, keeping its other keys. */
export function lockViewportContent(content: string): string {
  const entries = new Map(
    content
      .split(',')
      .map((part) => part.split('=').map((s) => s.trim()))
      .filter(([key]) => key)
      .map(([key, value]) => [key, value ?? ''] as [string, string])
  )
  for (const [key, value] of Object.entries(LOCKED_VIEWPORT)) entries.set(key, value)
  return [...entries].map(([key, value]) => (value ? `${key}=${value}` : key)).join(', ')
}

/**
 * Make the app behave like an installed app on phones and tablets: no pinch or double-tap page zoom,
 * and no auto-zoom when an input takes focus. Text stays readable because the app follows the
 * device's text size instead (TextScaleContext).
 *
 * - `maximum-scale=1, user-scalable=no` — Android Chrome honours both; iOS honours the first,
 *   which stops the focus zoom on inputs under 16px.
 * - `gesturestart` — iOS WebKit (Safari and Chrome on iPhone) ignores `user-scalable=no`, so the
 *   pinch is cancelled here. Touch devices only: on a Mac trackpad the same event is page zoom
 *   the user expects to keep.
 * - Double-tap zoom is off via `touch-action: manipulation` in base.css.
 */
export function installAppViewport(): void {
  if (typeof document === 'undefined') return

  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]')
  if (meta) meta.content = lockViewportContent(meta.content)

  if (!window.matchMedia?.('(pointer: coarse)').matches) return
  const cancel = (e: Event) => e.preventDefault()
  document.addEventListener('gesturestart', cancel, { passive: false })
  document.addEventListener('gesturechange', cancel, { passive: false })
}
