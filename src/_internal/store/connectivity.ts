import { create } from 'zustand'
import type { ApiError } from '@internal/lib/api-error'

type ConnectivityState = {
  down: boolean
  lastError: ApiError | null
  lastAttemptAt: number | null
  /** Bumped each time the api comes back — `useReconnect` fires on it. */
  retryNonce: number
  apiFailed: (error: ApiError) => void
  apiRecovered: () => void
}

// Set by the client interceptor (RFC 0072 §5.1) on every `environmental` failure, cleared on any
// successful call. <ConnectivityGate> reads `down` to mount the app-shell takeover panel.
export const useConnectivityStore = create<ConnectivityState>((set, get) => ({
  down: false,
  lastError: null,
  lastAttemptAt: null,
  retryNonce: 0,
  apiFailed: (error) => set({ down: true, lastError: error, lastAttemptAt: Date.now() }),
  apiRecovered: () => {
    if (!get().down) return
    set((s) => ({ down: false, lastError: null, retryNonce: s.retryNonce + 1 }))
  },
}))
