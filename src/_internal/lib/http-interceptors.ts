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

// Wraps the client's fetch so a thrown network error (server unreachable, DNS failure, offline)
// becomes an ApiError before it ever reaches a store's catch block. The hey-api client does NOT
// try/catch its own `fetch` call, so a thrown error here bypasses interceptors entirely — the
// connectivity store must be flipped right here, not just in the error interceptor above.
// It is also where every api call passes through the warmup tracker (<WarmupIndicator>).
export async function fetchWithApiError(request: Request): Promise<Response> {
  try {
    return await trackWarmup(() => globalThis.fetch(request))
  } catch (err) {
    const apiError = toApiError(err, undefined, request)
    useConnectivityStore.getState().apiFailed(apiError)
    throw apiError
  }
}
