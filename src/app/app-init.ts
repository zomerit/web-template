import { apiGetAuthorizeUrl, apiGetVersion, apiSession, apiTest } from '@/api'
import { BootErrorCode, ROUTE_GENERAL_ERROR } from '@/app/constants'
import { STORAGE_KEY__TOKEN } from '@internal/constants'
import { isUnauthorizedError } from '@internal/lib/api-error'
import { resolveLoginRedirect } from '@internal/lib'

function trimmedPath() {
  return window.location.pathname.replace(/^\/|\/$/g, '')
}

export async function appInit(): Promise<boolean | void> {
  // Preview mode (VITE_MOCK=true) — the Sapilon platform builds with this flag so
  // the app renders inside its preview iframe without a live backend or Cognito.
  if (import.meta.env.VITE_MOCK === 'true') {
    localStorage.setItem(STORAGE_KEY__TOKEN, 'mock-token')
    return
  }

  // Dev-only auth bypass: set VITE_DEV_BYPASS_AUTH=true in .env.development.local
  // to skip Cognito. Calls /api/auth/test (requires NODE_ENV=dev on the API) to get
  // a real signed JWT — never ships to production.
  if (import.meta.env.VITE_DEV_BYPASS_AUTH === 'true') {
    const email = import.meta.env.VITE_DEV_EMAIL
    const { data, error } = await apiTest({ body: { email } })
    if (error) throw new Error('Dev auth bypass failed — could not reach the API. Is the API server running?')
    const token = (data as { token?: string } | undefined)?.token
    if (!token) throw new Error('Dev auth bypass failed — no token returned from /api/auth/test.')
    localStorage.setItem(STORAGE_KEY__TOKEN, token)
    return
  }

  // Already on the error page — surface the message from URL params and stop init.
  // Throwing here lets bootstrap's showFatalError display it; returning false would
  // leave the loader spinning indefinitely.
  if (trimmedPath() === ROUTE_GENERAL_ERROR) {
    const params = new URLSearchParams(window.location.search)
    throw new Error(params.get('message') ?? 'Startup failed.')
  }

  const query = new URLSearchParams(window.location.search)

  if (trimmedPath() === 'login-callback') {
    const sid = query.get('sid') ?? ''
    console.info('Login callback, sid:', sid)
    const { data } = await apiSession({ body: { sid } })
    if (!data?.token) throw new Error('Login failed — no token in session response.')
    localStorage.setItem(STORAGE_KEY__TOKEN, data.token)
    window.location.href = '/'
    return false
  }

  async function redirectToLogin() {
    const result = await apiGetAuthorizeUrl({ query: { back: location.origin + location.pathname } })
    const decision = resolveLoginRedirect(result)

    // A missing `authorizeUrl` would otherwise navigate to /undefined and, with no token,
    // re-enter login forever. Surface a boot error instead — resolveLoginRedirect also
    // flags the CloudFront SPA-fallback case (HTML served for /api/*) for admins.
    if (decision.kind === 'error') {
      const params = new URLSearchParams({ status: BootErrorCode.AUTHORIZE_URL_FAILED, message: decision.message })
      window.location.href = `/${ROUTE_GENERAL_ERROR}?${params}`
      return
    }

    location.href = decision.authorizeUrl
  }

  if (!localStorage.getItem(STORAGE_KEY__TOKEN)) {
    await redirectToLogin()
    return false
  }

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
