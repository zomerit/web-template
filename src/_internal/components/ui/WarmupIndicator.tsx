import { useEffect, useState } from 'react'
import { subscribeWaking } from '../../lib/warmup'
import { Spinner } from './Spinner'
import { Text } from './typography/Text'

const SHOW_DELAY_MS = 800
const MIN_VISIBLE_MS = 600

const s = {
  bar: 'pointer-events-none fixed inset-x-0 top-[var(--safe-top)] z-[60] h-0.5 overflow-hidden',
  comet:
    'absolute inset-y-0 w-2/5 bg-primary motion-safe:animate-[flow-comet_1.6s_cubic-bezier(0.4,0,0.2,1)_infinite] motion-reduce:left-0 motion-reduce:w-full motion-reduce:opacity-60',
  pill: 'pointer-events-none fixed left-1/2 top-3 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 shadow-md animate-in fade-in-0',
}

// Mounted once by bootstrap, above every route. When an api call has been waiting on a server
// that may be starting up (first call of the session, or the first after a long idle), shows a
// top progress bar and a "Waking up the server…" pill — one consistent signal, instead of an
// unexplained delay in whichever part of the app the user happened to touch first.
export function WarmupIndicator() {
  const [visible, setVisible] = useState(false)

  useEffect(() => subscribeWaking(setVisible, { showDelayMs: SHOW_DELAY_MS, minVisibleMs: MIN_VISIBLE_MS }), [])

  if (!visible) return null

  return (
    <>
      <div className={s.bar} data-component="WarmupIndicator" data-part="bar" aria-hidden>
        <div className={s.comet} />
      </div>
      <div className={s.pill} data-component="WarmupIndicator" data-part="pill" role="status" aria-live="polite">
        <Spinner size="sm" aria-hidden />
        <Text role="caption" color="muted">
          Waking up the server…
        </Text>
      </div>
    </>
  )
}
