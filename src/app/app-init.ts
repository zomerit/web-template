import { apiGetAuthorizeUrl, apiGetVersion, apiSession, apiTest } from '@/api'
import { BootErrorCode, ROUTE_GENERAL_ERROR } from '@/app/constants'
import { STORAGE_KEY__TOKEN } from '@internal/constants'
import { apiFailureDetail, isUnauthorizedError } from '@internal/lib/api-error'
import { completeLogin, startLogin } from '@internal/lib'

function trimmedPath() {
  return window.location.pathname.replace(/^\/|\/$/g, '')
}

export async function appInit(): Promise<boolean | void> {
  // Checked *before* VITE_MOCK on purpose: both flags travel together in the bootstrapped
  // .env.development.local, and the moment there is a real API to answer, a live JWT is the
  // right answer. Mock mode first would park `mock-token` in localStorage and turn every
  // call to that API into a 401 "Invalid token".
  if (import.meta.env.VITE_DEV_BYPASS_AUTH === 'true' && (await devBypassSignIn())) return

  // Preview mode (VITE_MOCK=true) — the Sapilon platform builds with this flag so
  // the app renders inside its preview iframe without a live backend or Cognito.
  if (import.meta.env.VITE_MOCK === 'true') {
    localStorage.setItem(STORAGE_KEY__TOKEN, 'mock-token')
    return
  }

  // Already on the error page — surface the message from URL params and stop init.
  // Throwing here lets bootstrap's showFatalError display it; returning false would
  // leave the loader spinning indefinitely.
  if (trimmedPath() === ROUTE_GENERAL_ERROR) {
    const params = new URLSearchParams(window.location.search)
    throw new Error(params.get('message') ?? 'Startup failed.')
  }

  if (trimmedPath() === 'login-callback') return finishLogin()

  if (!localStorage.getItem(STORAGE_KEY__TOKEN)) {
    await redirectToLogin()
    return false
  }

  return connectToApi()
}

/**
 * Dev-only auth bypass: set VITE_DEV_BYPASS_AUTH=true in .env.development.local to skip Cognito.
 * Calls /api/auth/test (requires NODE_ENV=dev on the API) to get a real signed JWT — never ships
 * to production. True once a token is stored; false to fall through to mock mode.
 */
async function devBypassSignIn(): Promise<boolean> {
  const email = import.meta.env.VITE_DEV_EMAIL
  const { data, error } = await apiTest({ body: { email } })
  const token = (data as { token?: string } | undefined)?.token
  if (!error && token) {
    localStorage.setItem(STORAGE_KEY__TOKEN, token)
    return true
  }
  // The bypass yielded no token. With mock mode also on that's the expected state — fall
  // through to it; otherwise there's no backend to fall back to, so surface the failure.
  if (import.meta.env.VITE_MOCK === 'true') return false
  throw new Error(
    error
      ? // An `error` means the api answered and refused — most often an email with no
        // account. Name the real cause, so the reader isn't sent off to restart a server
        // that was already up.
        `Dev auth bypass failed for ${email || '(VITE_DEV_EMAIL is not set)'} — ${apiFailureDetail(error)}`
      : 'Dev auth bypass failed — no token returned from /api/auth/test.'
  )
}

async function finishLogin(): Promise<false> {
  try {
    // Redeems the code with the PKCE verifier this tab kept (or an older api's `sid`).
    const { token, returnTo } = await completeLogin((body) => apiSession({ body }))
    localStorage.setItem(STORAGE_KEY__TOKEN, token)
    window.location.replace(returnTo)
  } catch (err) {
    // Reloading this URL would fail the same way — let "Try again" start a fresh sign-in.
    window.history.replaceState(null, '', '/')
    throw err
  }
  return false
}

async function redirectToLogin() {
  const decision = await startLogin((params) => apiGetAuthorizeUrl({ query: params }))

  // A missing `authorizeUrl` would otherwise navigate to /undefined and, with no token,
  // re-enter login forever. Surface a boot error instead — resolveLoginRedirect also
  // flags the CloudFront SPA-fallback case (HTML served for /api/*) for admins.
  if (decision.kind === 'error') {
    const params = new URLSearchParams({ status: BootErrorCode.AUTHORIZE_URL_FAILED, message: decision.message })
    window.location.href = `/${ROUTE_GENERAL_ERROR}?${params}`
    return
  }

  if (decision.kind === 'redirect') location.href = decision.authorizeUrl
}

/** Confirms the stored token against the api; signs in again when it has lapsed. */
async function connectToApi(): Promise<false | void> {
  const { data: version, response } = await apiGetVersion()

  if (isUnauthorizedError(response)) {
    await redirectToLogin()
    return false
  }

  if (!version?.version) {
    console.error('Failed to connect to api service (no valid response from /version endpoint)!')
    const params = new URLSearchParams({
      status: BootErrorCode.ECONNREFUSED,
      message:
        'Failed to connect to the api service! Please make sure the api service is running and your network is connected.',
    })
    window.location.href = `/${ROUTE_GENERAL_ERROR}?${params}`
    return false
  }

  console.debug('Connected to api service version:', version.version)
}
