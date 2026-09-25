import type { Client } from '@hey-api/client-fetch'
import { useConnectivityStore } from '../store/connectivity'
import { toApiError } from './api-error'
import { isRejectedSession, restartSignIn } from './session-expiry'
import { trackWarmup } from './warmup'

// Layer 1 (RFC 0072 §5.1) — normalizes every SDK failure into ApiError and, for `environmental`
// failures, flips the connectivity store so <ConnectivityGate> can take over (§5.2). Call once
// per app from src/app/http.ts, right after client.setConfig.
export function registerErrorInterceptors(client: Client): void {
  client.interceptors.response.use((response, request) => {
    if (response.ok) useConnectivityStore.getState().apiRecovered()
    // A rejected session is not this page's failure — send the user back to sign in.
    else if (isRejectedSession(response, request)) restartSignIn()
    return response
  })

  client.interceptors.error.use((error, response, request) => {
    const apiError = toApiError(error, response, request)
    if (apiError.kind === 'environmental') useConnectivityStore.getState().apiFailed(apiError)
    return apiError
  })
}

// A failed read is retried this many times, after these pauses, before it counts as a failure.
// ~5s in all: long enough to ride out a server scaled to zero starting up — its first burst of
// calls is exactly when a gateway answers 502/503/504 for it — short enough that a server that is
// really down still reaches <ConnectivityGate> promptly.
const RETRY_DELAYS_MS = [500, 1500, 3000]

// Only a call that is safe to send twice is retried: a mutation that timed out at the gateway may
// still have landed, and repeating it could create the thing twice.
const IDEMPOTENT_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

// Answered by a gateway for an api that did not answer (same line as api-error's `environmental`).
function isGatewayFailure(response: Response): boolean {
  return response.status >= 502 && response.status <= 504
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// Sends `request`, retrying a read that failed only because the server did not answer. Without
// this, a cold start surfaced as a burst of "Can't reach the server" takeovers, each cleared a
// moment later by whichever parallel call got through — the gate flickering over a page that
// was, in fact, loading.
async function sendWithRetry(request: Request): Promise<Response> {
  const retryable = IDEMPOTENT_METHODS.has(request.method)
  for (let attempt = 0; ; attempt++) {
    const delay = retryable ? RETRY_DELAYS_MS[attempt] : undefined
    const last = delay === undefined
    try {
      // A clone per attempt: a Request can be sent only once.
      const response = await globalThis.fetch(last ? request : request.clone())
      if (last || !isGatewayFailure(response)) return response
    } catch (err) {
      // Aborted by the caller, or the device is offline (useOnline's banner covers that) —
      // waiting and trying again cannot help.
      if (last || request.signal?.aborted || navigator.onLine === false) throw err
    }
    await sleep(delay)
  }
}

// Wraps the client's fetch so a thrown network error (server unreachable, DNS failure, offline)
// becomes an ApiError before it ever reaches a store's catch block. The hey-api client does NOT
// try/catch its own `fetch` call, so a thrown error here bypasses interceptors entirely — the
// connectivity store must be flipped right here, not just in the error interceptor above.
// It is also where every api call passes through the warmup tracker (<WarmupIndicator>), and
// where a read the server did not answer is retried (`sendWithRetry`).
export async function fetchWithApiError(request: Request): Promise<Response> {
  try {
    return await trackWarmup(() => sendWithRetry(request))
  } catch (err) {
    const apiError = toApiError(err, undefined, request)
    useConnectivityStore.getState().apiFailed(apiError)
    throw apiError
  }
}
