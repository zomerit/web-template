import { create } from 'zustand'

// After this long without an answer from the api, the next call may land on a server that has
// been scaled to zero (a Lambda reclaimed after idling) and has to start up before it answers.
export const WARMUP_IDLE_MS = 5 * 60_000

type WarmupState = {
  lastAnsweredAt: number | null
  coldRequests: number
  epoch: number
  requestStarted: () => number | null
  requestSettled: (epoch: number | null, answered: boolean) => void
}

// Tracks api calls that may be waiting on a cold start — the first call of a session, or the
// first after WARMUP_IDLE_MS of silence. The browser can't see a cold start, so this is a
// heuristic: `coldRequests > 0` only means "a call is out and the server may still be waking".
// Fed by fetchWithApiError; read by <WarmupIndicator> and the boot loader.
export const useWarmupStore = create<WarmupState>((set, get) => ({
  lastAnsweredAt: null,
  coldRequests: 0,
  epoch: 0,
  // Returns the epoch a cold-suspect call belongs to, or null for a call to a known-warm server.
  requestStarted: () => {
    const { lastAnsweredAt, epoch } = get()
    if (lastAnsweredAt !== null && Date.now() - lastAnsweredAt < WARMUP_IDLE_MS) return null
    set((s) => ({ coldRequests: s.coldRequests + 1 }))
    return epoch
  },
  // Any answer proves the server is up, so it clears every cold call still out and starts a new
  // epoch — a stale call settling later must not decrement a count it no longer belongs to.
  requestSettled: (epoch, answered) => {
    if (answered) {
      set((s) => ({ lastAnsweredAt: Date.now(), coldRequests: 0, epoch: s.epoch + 1 }))
      return
    }
    if (epoch === null || epoch !== get().epoch) return
    set((s) => ({ coldRequests: Math.max(0, s.coldRequests - 1) }))
  },
}))
