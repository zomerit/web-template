import { useConnectivityStore } from '../store/connectivity'
import { useWarmupStore, WARMUP_IDLE_MS } from '../store/warmup'

// A gateway 502/503/504 is answering *for* the api, not the api itself (same line as
// api-error's `environmental` classification) — it doesn't prove the server is warm.
function isApiAnswer(response: Response): boolean {
  return response.status < 502
}

// Wraps one api call so the warmup store knows it is out, and whether the server answered.
export async function trackWarmup(send: () => Promise<Response>): Promise<Response> {
  const epoch = useWarmupStore.getState().requestStarted()
  try {
    const response = await send()
    useWarmupStore.getState().requestSettled(epoch, isApiAnswer(response))
    return response
  } catch (err) {
    useWarmupStore.getState().requestSettled(epoch, false)
    throw err
  }
}

// When the user comes back to a tab that has been idle long enough for the server to scale
// down, ping it straight away — it starts waking while they are still reading the screen, so
// the wait happens once, up front, instead of on whichever click they make first.
function warmUpIfIdle() {
  if (document.visibilityState !== 'visible') return
  const { lastAnsweredAt, coldRequests } = useWarmupStore.getState()
  // Never answered yet → boot is still in charge. Already waiting → don't pile on probes.
  if (lastAnsweredAt === null || coldRequests > 0) return
  if (Date.now() - lastAnsweredAt < WARMUP_IDLE_MS) return
  // The connectivity gate runs its own /api/health backoff while the api is down.
  if (useConnectivityStore.getState().down) return
  trackWarmup(() => fetch('/api/health')).catch(() => {
    // Unreachable is the connectivity gate's concern, surfaced by the next real call.
  })
}

// Call once at boot. Returns an uninstaller (tests).
export function installWarmupOnResume(): () => void {
  const events = ['visibilitychange', 'focus', 'online', 'pageshow'] as const
  const target = (event: (typeof events)[number]) => (event === 'visibilitychange' ? document : window)
  for (const event of events) target(event).addEventListener(event, warmUpIfIdle)
  return () => {
    for (const event of events) target(event).removeEventListener(event, warmUpIfIdle)
  }
}

type WakingOptions = {
  // Wait this long before announcing — a warm server usually answers first, and a flash of
  // "waking up" on every idle click would be worse than none.
  showDelayMs: number
  // Once shown, stay at least this long so it doesn't blink off the moment it appears.
  minVisibleMs: number
}

// Calls `listener(true)` once cold-suspect calls have been out for `showDelayMs`, and
// `listener(false)` when they have all settled (no sooner than `minVisibleMs` after showing).
export function subscribeWaking(listener: (visible: boolean) => void, options: WakingOptions): () => void {
  let visible = false
  let shownAt = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  function update(waking: boolean) {
    clearTimeout(timer)
    if (waking && !visible) {
      timer = setTimeout(() => {
        visible = true
        shownAt = Date.now()
        listener(true)
      }, options.showDelayMs)
    } else if (!waking && visible) {
      timer = setTimeout(
        () => {
          visible = false
          listener(false)
        },
        Math.max(0, options.minVisibleMs - (Date.now() - shownAt))
      )
    }
  }

  update(useWarmupStore.getState().coldRequests > 0)
  const unsubscribe = useWarmupStore.subscribe((state, prev) => {
    const waking = state.coldRequests > 0
    if (waking !== prev.coldRequests > 0) update(waking)
  })

  return () => {
    clearTimeout(timer)
    unsubscribe()
  }
}
