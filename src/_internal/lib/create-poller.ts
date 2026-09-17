/**
 * A polling loop that asks for less than `setInterval` does.
 *
 * Three things every hand-rolled poller in this app used to get wrong:
 *
 * - **It backs off.** A job's first seconds are where the steps move; the tenth minute of a
 *   test run is not. The schedule stretches the gap as the run ages, and a tick that reports
 *   `'progress'` winds it back to the top.
 * - **It stops while the tab is hidden.** Runs take minutes and people switch away — a
 *   backgrounded tab used to keep hitting the api at full rate for nothing. The loop parks on
 *   `visibilitychange` and polls immediately on return, so coming back is never a stale wait.
 * - **Ticks never overlap.** Each next tick is scheduled from the previous one's completion,
 *   not from a fixed drumbeat, so a slow response can't stack requests behind it.
 *
 * Use `usePolling` / `useJob` from React. Reach for this directly only from imperative code
 * that owns its own lifecycle — a Zustand store, a queue driving one app at a time.
 */

/** One stage of a backoff schedule: from `after` ms into the run, poll `every` ms. */
export type PollStep = { after: number; every: number }

/** A fixed interval in ms, or stages applied by how long the loop has been running. */
export type PollSchedule = number | PollStep[]

/**
 * What a tick tells the loop to do next.
 * - `'stop'` — the thing being watched is finished; stop polling.
 * - `'progress'` — it moved; reset the backoff so the next stretch is watched closely again.
 * - `undefined` — nothing to report; keep backing off.
 */
export type PollOutcome = 'stop' | 'progress' | void

/**
 * Watching a background job: close attention while it starts, then progressively less.
 * A tick returning `'progress'` restarts this from the top.
 */
export const JOB_POLL_SCHEDULE: PollStep[] = [
  { after: 0, every: 2_000 },
  { after: 20_000, every: 5_000 },
  { after: 120_000, every: 10_000 },
]

export type PollerOptions = {
  tick: () => PollOutcome | Promise<PollOutcome>
  /** Default: `JOB_POLL_SCHEDULE`. */
  schedule?: PollSchedule
  /** Poll once on `start()` rather than waiting out the first interval. Default `true`. */
  immediate?: boolean
}

export type Poller = {
  start: () => void
  stop: () => void
  /** Wind the backoff back to the fastest stage without interrupting the loop. */
  reset: () => void
}

function toSteps(schedule: PollSchedule): PollStep[] {
  return typeof schedule === 'number' ? [{ after: 0, every: schedule }] : schedule
}

/** The gap to use `elapsed` ms into the run — the last stage whose `after` has passed. */
export function pollInterval(schedule: PollSchedule, elapsed: number): number {
  const steps = toSteps(schedule)
  let every = steps[0]?.every ?? 0
  for (const step of steps) if (elapsed >= step.after) every = step.every
  return every
}

const hidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden'

export function createPoller({ tick, schedule = JOB_POLL_SCHEDULE, immediate = true }: PollerOptions): Poller {
  let timer: ReturnType<typeof setTimeout> | null = null
  let running = false
  // Bumped on every start, so a tick still in flight from before a stop/start pair can't
  // resume the old loop alongside the new one.
  let generation = 0
  let startedAt = 0
  let parked = false

  const onVisibilityChange = () => {
    if (hidden()) return
    unpark()
    if (running) void run()
  }

  /** Nobody is looking — stop asking, and pick straight back up on return. */
  const park = () => {
    if (parked) return
    parked = true
    document.addEventListener('visibilitychange', onVisibilityChange)
  }

  const unpark = () => {
    if (!parked) return
    parked = false
    document.removeEventListener('visibilitychange', onVisibilityChange)
  }

  const scheduleNext = () => {
    if (!running) return
    if (hidden()) return park()
    timer = setTimeout(() => void run(), pollInterval(schedule, Date.now() - startedAt))
  }

  const run = async () => {
    if (!running) return
    if (hidden()) return park()
    const current = generation
    let outcome: PollOutcome
    try {
      outcome = await tick()
    } catch (err) {
      // A failed tick is one missed poll, not the end of the loop — left unhandled it would
      // stop polling for good while `running` stayed true, so `start()` could never revive it.
      console.error('[poller] tick failed', err)
    }
    // `stop()` may have run while the request was in flight — a closed dialog, an unmount.
    if (!running || current !== generation) return
    if (outcome === 'stop') return stop()
    if (outcome === 'progress') startedAt = Date.now()
    scheduleNext()
  }

  const start = () => {
    if (running) return
    running = true
    generation++
    startedAt = Date.now()
    if (immediate) void run()
    else scheduleNext()
  }

  const stop = () => {
    running = false
    if (timer) clearTimeout(timer)
    timer = null
    unpark()
  }

  return { start, stop, reset: () => (startedAt = Date.now()) }
}
