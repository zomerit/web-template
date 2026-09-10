import { useEffect, useRef } from 'react'
import { createPoller, type PollOutcome, type PollSchedule } from './create-poller'

export type UsePollingOptions = {
  /** Poll only while this holds. Flipping it back on polls immediately. Default `true`. */
  enabled?: boolean
  /** A number or a module-level constant — an inline array would restart the loop every render. */
  schedule?: PollSchedule
  /** Poll once on start rather than waiting out the first interval. Default `true`. */
  immediate?: boolean
  /** Restart the loop, backoff included, when this changes — the id of the thing being watched. */
  restartKey?: string | number | null
}

/**
 * Poll for as long as `enabled` holds, backing off as the wait grows and pausing while the tab
 * is hidden (see `createPoller`). The callback may be a fresh closure every render; the loop
 * always calls the latest one.
 */
export function usePolling(tick: () => PollOutcome | Promise<PollOutcome>, options: UsePollingOptions = {}): void {
  const { enabled = true, schedule, immediate, restartKey = null } = options

  const tickRef = useRef(tick)
  useEffect(() => {
    tickRef.current = tick
  })

  useEffect(() => {
    if (!enabled) return
    const poller = createPoller({ tick: () => tickRef.current(), schedule, immediate })
    poller.start()
    return poller.stop
  }, [enabled, schedule, immediate, restartKey])
}
