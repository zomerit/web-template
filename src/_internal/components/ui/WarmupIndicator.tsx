import { useEffect, useState } from 'react'
import { subscribeWaking } from '../../lib/warmup'
import { Spinner } from './Spinner'
import { Text } from './typography/Text'
import { kitMessages } from '@internal/lib'

const SHOW_DELAY_MS = 800
const MIN_VISIBLE_MS = 600
// How long the bar runs alone before a note joins it — most wake-ups finish well inside this.
const STALLED_AFTER_MS = 7_000

const s = {
  bar: 'pointer-events-none fixed inset-x-0 top-[var(--safe-top)] z-blocking h-0.5 overflow-hidden',
  comet:
    'absolute inset-y-0 w-2/5 bg-primary start-0 will-change-transform motion-safe:animate-[warmup-comet_1.6s_cubic-bezier(0.4,0,0.2,1)_infinite] motion-reduce:w-full motion-reduce:opacity-60',
  status: (stalled: boolean) =>
    stalled
      ? 'pointer-events-none fixed left-1/2 top-3 z-blocking flex -translate-x-1/2 items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 shadow-overlay animate-in fade-in-0'
      : 'sr-only',
}

// Mounted once by bootstrap, above every route. When an api call has been waiting on a server
// that may be starting up (first call of the session, or the first after a long idle), shows a
// thin top progress bar — the ordinary "loading" signal, without telling users about servers.
// Screen readers hear "Loading…"; only a wait long enough to look frozen adds a visible
// "Still loading…" note.
export function WarmupIndicator() {
  const [visible, setVisible] = useState(false)
  const [stalled, setStalled] = useState(false)

  useEffect(() => {
    const onChange = (next: boolean) => {
      setVisible(next)
      if (!next) setStalled(false)
    }
    return subscribeWaking(onChange, { showDelayMs: SHOW_DELAY_MS, minVisibleMs: MIN_VISIBLE_MS })
  }, [])

  useEffect(() => {
    if (!visible) return
    const timer = setTimeout(() => setStalled(true), STALLED_AFTER_MS)
    return () => clearTimeout(timer)
  }, [visible])

  if (!visible) return null

  return (
    <>
      <div className={s.bar} data-component="WarmupIndicator" data-part="bar" aria-hidden>
        <div className={s.comet} />
      </div>
      <div
        className={s.status(stalled)}
        data-component="WarmupIndicator"
        data-part="status"
        role="status"
        aria-live="polite"
      >
        {stalled && <Spinner size="sm" aria-hidden />}
        <Text role="caption" color="muted">
          {stalled ? kitMessages().common.stillLoading : kitMessages().common.loading}
        </Text>
      </div>
    </>
  )
}
