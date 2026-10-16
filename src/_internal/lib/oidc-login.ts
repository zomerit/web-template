import { apiFailureDetail } from './api-error'
import { BASE_URL } from './base-url'
import { isNativeShell, signInNatively } from './native-shell'
import { refreshSession } from './session-refresh'
import { trimTrailing } from './trim-trailing'
import { resolveLoginRedirect, type LoginRedirectDecision } from './resolve-login-redirect'
import { setServices } from './session-token'

/**
 * The browser half of sign-in (authorization code flow with PKCE, RFC 7636).
 *
 * `startLogin` makes a random code verifier, sends only its SHA-256 challenge to the api, and keeps
 * the verifier and the returned `state` in this tab's sessionStorage. The provider binds the code
 * to that challenge; the api's callback hands the code back to `/login-callback`, where
 * `completeLogin` checks `state` (so a callback this tab didn't start is refused — login CSRF)
 * and redeems the code with the verifier. A stolen code is useless without it.
 *
 * Where PKCE can't run — no Web Crypto (an `http://` LAN address), no sessionStorage, or an api
 * that predates it — both halves fall back to the legacy `sid` exchange.
 *
 * Inside the iOS app, `startLogin` first tries the refresh cookie (someone whose session lapsed is
 * still signed in), then hands sign-in to the app instead of navigating (RFC 0135 §5.2). The app's
 * own sign-in screen puts the refresh cookie in this page's cookie store, and `/auth/refresh` turns
 * it into a session; or its system sheet returns the provider's callback for this tab to load —
 * whose sessionStorage still holds the verifier. The app never sees a session token.
 */

const LOGIN_TRANSACTION_KEY = 'oidc-login'

type LoginTransaction = { state: string; codeVerifier: string; returnTo: string }

export type AuthorizeUrlResult = {
  data?: { authorizeUrl?: string; state?: string } | null
  response?: Response
}

export type SessionExchangeBody = { sid?: string; code?: string; codeVerifier?: string }

export type SessionExchangeResult = { data?: { token?: string; services?: string[] } | null; error?: unknown }

function base64url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '') // `=` is only ever padding
}

/** A PKCE verifier and its S256 challenge, or `null` when this context has no Web Crypto. */
export async function createPkcePair(): Promise<{ verifier: string; challenge: string } | null> {
  const webCrypto = globalThis.crypto
  if (!webCrypto?.subtle || typeof webCrypto.getRandomValues !== 'function') return null
  const verifier = base64url(webCrypto.getRandomValues(new Uint8Array(32)))
  const digest = await webCrypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return { verifier, challenge: base64url(new Uint8Array(digest)) }
}

function canUseSessionStorage(): boolean {
  try {
    sessionStorage.setItem(LOGIN_TRANSACTION_KEY, '')
    sessionStorage.removeItem(LOGIN_TRANSACTION_KEY)
    return true
  } catch {
    return false
  }
}

/** Reads and clears the stored login — a code is redeemed once, and so is its transaction. */
function takeTransaction(): LoginTransaction | null {
  try {
    const raw = sessionStorage.getItem(LOGIN_TRANSACTION_KEY)
    sessionStorage.removeItem(LOGIN_TRANSACTION_KEY)
    return raw ? (JSON.parse(raw) as LoginTransaction) : null
  } catch {
    return null
  }
}

/** Only a path on this origin — never `//host` or a full URL. */
function safeReturnTo(path: string | undefined): string {
  return path && path.startsWith('/') && !path.startsWith('//') ? path : BASE_URL
}

/** `navigated`: sign-in already moved this tab on (the iOS shell's sheet returned) — do nothing. */
export type LoginStartDecision = LoginRedirectDecision | { kind: 'navigated' }

/**
 * Starts sign-in. `getAuthorizeUrl` wraps the app's generated `/auth/authorize-url` call. The
 * caller navigates to `decision.authorizeUrl` on `redirect`, reports `decision.message` on
 * `error`, and does nothing on `navigated`.
 */
export async function startLogin(
  getAuthorizeUrl: (query: { back: string; codeChallenge?: string }) => Promise<AuthorizeUrlResult>
): Promise<LoginStartDecision> {
  const here = `${location.pathname}${location.search}${location.hash}`
  // RFC 0135 §5.2 — in the app, a lapsed session with a good refresh cookie never sees the form.
  if (isNativeShell() && (await refreshSession())) return replaceTo(here)

  const pkce = canUseSessionStorage() ? await createPkcePair() : null
  // RFC 0117 §7 — the app's own base (`https://web.x.com/studio/`), not the page it happens to be on: the
  // api returns to `<back>login-callback`, which this app's router resolves under its mount.
  const back = location.origin + BASE_URL
  const result = await getAuthorizeUrl(pkce ? { back, codeChallenge: pkce.challenge } : { back })
  const decision = resolveLoginRedirect(result)

  const state = result.data?.state
  if (decision.kind === 'redirect' && pkce && state) {
    const transaction: LoginTransaction = {
      state,
      codeVerifier: pkce.verifier,
      returnTo: here,
    }
    sessionStorage.setItem(LOGIN_TRANSACTION_KEY, JSON.stringify(transaction))
  }

  if (decision.kind === 'redirect') {
    const native = await signInNatively(decision.authorizeUrl)
    // The app's sign-in screen set the refresh cookie: the session comes from `/auth/refresh`.
    if (native && 'session' in native) {
      if (await refreshSession()) {
        takeTransaction() // not redeemed: the sign-in never went through the provider's page
        return replaceTo(here)
      }
      return decision
    }
    // Same tab, because the verifier is in this sessionStorage. Same origin only — the shell must
    // not be able to send the page anywhere else.
    if (native && 'callbackUrl' in native && sameOrigin(native.callbackUrl)) {
      location.replace(native.callbackUrl)
      return { kind: 'navigated' }
    }
  }
  return decision
}

/** Signed in already: back to where sign-in started, on this origin only. */
function replaceTo(path: string): LoginStartDecision {
  location.replace(safeReturnTo(path))
  return { kind: 'navigated' }
}

function sameOrigin(url: string): boolean {
  try {
    return new URL(url).origin === location.origin
  } catch {
    return false
  }
}

/**
 * Finishes sign-in on `/login-callback`. `exchange` wraps the app's generated `/auth/session` call.
 * Returns the bearer token and the path the user was on when sign-in started. Throws with a
 * message written for the user when the callback can't be completed.
 */
export async function completeLogin(
  exchange: (body: SessionExchangeBody) => Promise<SessionExchangeResult>,
  search: string = location.search
): Promise<{ token: string; returnTo: string }> {
  const params = new URLSearchParams(search)
  const refused = params.get('error')
  if (refused) throw new Error(refusalMessage(refused, params.get('error_description')))
  const code = params.get('code')

  if (code) {
    const transaction = takeTransaction()
    if (!transaction || transaction.state !== params.get('state')) {
      throw new Error('This sign-in was not started in this browser tab. Please sign in again.')
    }
    const token = await redeem(exchange, { code, codeVerifier: transaction.codeVerifier })
    return { token, returnTo: safeReturnTo(transaction.returnTo) }
  }

  const sid = params.get('sid')
  if (!sid) throw new Error('Sign-in failed — the sign-in response carried no code.')
  return { token: await redeem(exchange, { sid }), returnTo: BASE_URL }
}

/**
 * What to tell someone the provider turned away. Cognito wraps a sign-up trigger's own words
 * ("PreSignUp failed with error Sign-up is by invitation only…. ") — those are written for people
 * (RFC 0121 §9), so they are shown as they are; anything else gets a plain sentence.
 */
export function refusalMessage(error: string, description: string | null): string {
  const fromTrigger = /^\s*Pre ?Sign ?Up failed with error\s*/i
  if (description && fromTrigger.test(description)) {
    return `${trimTrailing(description.replace(fromTrigger, '').trim(), '.')}.`
  }
  if (error === 'access_denied') return 'Sign-in was cancelled. Please sign in again.'
  return 'Sign-in failed. Please sign in again.'
}

async function redeem(
  exchange: (body: SessionExchangeBody) => Promise<SessionExchangeResult>,
  body: SessionExchangeBody
): Promise<string> {
  const { data, error } = await exchange(body)
  if (data?.token) {
    setServices(data.services)
    return data.token
  }
  throw new Error(
    error ? `Sign-in failed — ${apiFailureDetail(error)}` : 'Sign-in failed — no token in the session response.'
  )
}
