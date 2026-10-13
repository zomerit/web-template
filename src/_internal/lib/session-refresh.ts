import { devSignInEnabled, setServices, setToken } from './session-token'
import { trimTrailing } from './trim-trailing'

/**
 * Keeps a signed-in user signed in (RFC 0103). The api sets an `HttpOnly` refresh cookie at sign-in;
 * when a session lapses, `refreshSession` trades it at `POST <api>/auth/refresh` for a new session
 * token, so `fetchWithApiError` can resend the call instead of sending the user back to sign in.
 * The page never sees the refresh credential — only the new session token.
 */

let apiBase = '/api'
let inFlight: Promise<string | null> | null = null

/** Where the api lives, as the app's client was configured. Called by `registerErrorInterceptors`. */
export function configureSessionRefresh(baseUrl: string | undefined): void {
  if (baseUrl !== undefined) apiBase = trimTrailing(baseUrl, '/')
}

/** Where the api lives, for `_internal` calls that can't go through the app's generated client. */
export function getApiBase(): string {
  return apiBase
}

/**
 * A new session token, already stored, or `null` when the api refused (no cookie, the identity
 * provider said no, an api without `/auth/refresh`). Every call that asks while a refresh is in
 * flight shares it — a page's burst of 401s makes one refresh, not one each. Dev sign-in sessions
 * have no refresh cookie; they sign back in on their own (RFC 0101), so this does nothing there.
 */
export function refreshSession(): Promise<string | null> {
  if (devSignInEnabled()) return Promise.resolve(null)
  inFlight ??= requestRefresh().finally(() => {
    inFlight = null
  })
  return inFlight
}

async function requestRefresh(): Promise<string | null> {
  try {
    // Raw fetch, not the generated client: this must not pass back through fetchWithApiError.
    const response = await fetch(`${apiBase}/auth/refresh`, { method: 'POST', credentials: 'same-origin' })
    if (!response.ok) return null
    const { token, services } = (await response.json()) as { token?: string; services?: unknown }
    if (!token) return null
    setToken(token)
    setServices(services)
    return token
  } catch {
    return null
  }
}
