import { apiGetAuthorizeUrl, apiGetVersion, apiSession, apiTest, apiTestAccounts } from '@/api'
import { BootErrorCode, ROUTE_GENERAL_ERROR } from '@/app/constants'
import { isUnauthorizedError } from '@internal/lib/api-error'
import { appPathname, BASE_URL, completeLogin, getToken, setToken, startLogin, withBase } from '@internal/lib'
import { isPublicPath } from './public-path'

function trimmedPath() {
  return appPathname().replace(/^\/|\/$/g, '')
}

export async function appInit(): Promise<boolean | void> {
  // Public pages (`/public/*`) need no session: mount at once. A token already in the tab stays.
  if (isPublicPath()) return

  // Dev sign-in (the Build Server preview and local dev): with no session, a page to pick or
  // create a test user stands in for Cognito, and `/api/auth/test` (served only when the api runs
  // with NODE_ENV=dev) mints the session. Checked *before* VITE_MOCK on purpose: both flags travel
  // together in the bootstrapped .env.development.local, and the moment there is a real API to
  // answer, a live JWT is the right answer. The import is dynamic so production bundles never
  // carry the page.
  if (import.meta.env.VITE_DEV_BYPASS_AUTH === 'true') {
    const { devSignIn, devSignInUnreachableMessage } = await import('@internal/components/dev-sign-in')
    const result = await devSignIn(
      { listAccounts: () => apiTestAccounts(), signIn: (body) => apiTest({ body }) },
      { defaultEmail: import.meta.env.VITE_DEV_EMAIL }
    )
    // Not a bare return: connectToApi loads the initial data (account, topics, contacts) before the UI shows.
    if (result === 'signed-in') return connectToApi()
    // No api answered, even after waiting for one that was starting. With mock mode also on that's
    // expected — fall through to it. The message differs inside the studio's preview, where nobody
    // can run a command.
    if (import.meta.env.VITE_MOCK !== 'true') throw new Error(devSignInUnreachableMessage())
  }

  // Preview mode (VITE_MOCK=true) — the Sapilon platform builds with this flag so
  // the app renders inside its preview iframe without a live backend or Cognito.
  if (import.meta.env.VITE_MOCK === 'true') {
    setToken('mock-token')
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

  if (!getToken()) {
    await redirectToLogin()
    return false
  }

  return connectToApi()
}

async function finishLogin(): Promise<false> {
  try {
    // Redeems the code with the PKCE verifier this tab kept (or an older api's `sid`).
    const { token, returnTo } = await completeLogin((body) => apiSession({ body }))
    setToken(token)
    window.location.replace(returnTo)
  } catch (err) {
    // Reloading this URL would fail the same way — let "Try again" start a fresh sign-in.
    window.history.replaceState(null, '', BASE_URL)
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
    window.location.href = `${withBase(ROUTE_GENERAL_ERROR)}?${params}`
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
    window.location.href = `${withBase(ROUTE_GENERAL_ERROR)}?${params}`
    return false
  }

  console.debug('Connected to api service version:', version.version)
}
