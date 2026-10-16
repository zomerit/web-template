import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { completeLogin, createPkcePair, refusalMessage, startLogin } from './oidc-login'

const refresh = vi.hoisted(() => ({ answers: [] as (string | null)[], calls: 0 }))
vi.mock('./session-refresh', () => ({
  refreshSession: async () => {
    refresh.calls++
    return refresh.answers.shift() ?? null
  },
}))

const AUTHORIZE_URL = 'https://auth.example.com/oauth2/authorize?client_id=x'

async function sha256base64url(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '')
}

describe('oidc login', () => {
  beforeEach(() => {
    sessionStorage.clear()
    window.history.replaceState(null, '', '/tasks?view=open')
  })
  afterEach(() => vi.restoreAllMocks())

  it('makes an RFC 7636 verifier whose challenge is its SHA-256', async () => {
    const pair = await createPkcePair()
    expect(pair?.verifier).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(pair?.challenge).toBe(await sha256base64url(pair!.verifier))
  })

  it('sends a challenge, then redeems the returned code with the matching verifier', async () => {
    let challenge = ''
    const decision = await startLogin(async (query) => {
      challenge = query.codeChallenge ?? ''
      // RFC 0117 §7 — the app's base, not the page it is on.
      expect(query.back).toBe(`${location.origin}/`)
      return { data: { authorizeUrl: AUTHORIZE_URL, state: 'nonce..pkce' } }
    })
    expect(decision).toEqual({ kind: 'redirect', authorizeUrl: AUTHORIZE_URL })

    const exchange = vi.fn().mockResolvedValue({ data: { token: 'bearer' } })
    const result = await completeLogin(exchange, '?code=abc&state=nonce..pkce')

    const { codeVerifier } = exchange.mock.calls[0][0]
    expect(await sha256base64url(codeVerifier)).toBe(challenge)
    expect(exchange).toHaveBeenCalledWith({ code: 'abc', codeVerifier })
    expect(result).toEqual({ token: 'bearer', returnTo: '/tasks?view=open' })
  })

  it('refuses a callback whose state this tab did not start, and a replayed one', async () => {
    await startLogin(async () => ({ data: { authorizeUrl: AUTHORIZE_URL, state: 'mine' } }))
    const exchange = vi.fn()

    await expect(completeLogin(exchange, '?code=abc&state=theirs')).rejects.toThrow(/not started in this browser tab/)
    // The failed attempt consumed the stored login, so the right state can't be replayed after it.
    await expect(completeLogin(exchange, '?code=abc&state=mine')).rejects.toThrow(/not started in this browser tab/)
    expect(exchange).not.toHaveBeenCalled()
  })

  it('falls back to the legacy sid exchange', async () => {
    const exchange = vi.fn().mockResolvedValue({ data: { token: 'bearer' } })
    await expect(completeLogin(exchange, '?sid=exchange-token')).resolves.toEqual({ token: 'bearer', returnTo: '/' })
    expect(exchange).toHaveBeenCalledWith({ sid: 'exchange-token' })
  })

  // An api that predates PKCE returns no state: nothing is stored, and its callback sends a sid.
  it('stores nothing when the api returns no state', async () => {
    await startLogin(async () => ({ data: { authorizeUrl: AUTHORIZE_URL } }))
    expect(sessionStorage.getItem('oidc-login')).toBeNull()
  })

  describe('inside the iOS shell', () => {
    beforeEach(() => {
      refresh.answers = []
      refresh.calls = 0
    })
    afterEach(() => {
      delete window.sapilonNative
      vi.unstubAllGlobals()
    })

    it('stays signed in through the refresh cookie, never asking for sign-in (RFC 0135)', async () => {
      const call = vi.fn(async () => null)
      window.sapilonNative = { platform: 'ios', version: '2', call }
      const replace = stubLocation()
      refresh.answers = ['token']
      const getAuthorizeUrl = vi.fn()

      const decision = await startLogin(getAuthorizeUrl)

      expect(decision).toEqual({ kind: 'navigated' })
      expect(replace).toHaveBeenCalledWith('/tasks')
      expect(getAuthorizeUrl).not.toHaveBeenCalled()
      expect(call).not.toHaveBeenCalled()
    })

    it('turns the app’s native sign-in into a session with the refresh cookie', async () => {
      const call = vi.fn(async () => ({ session: 'cookie' }))
      window.sapilonNative = { platform: 'ios', version: '2', call }
      const replace = stubLocation()
      refresh.answers = [null, 'token'] // no cookie before the form, one after it

      const decision = await startLogin(async () => ({ data: { authorizeUrl: AUTHORIZE_URL, state: 's' } }))

      expect(call).toHaveBeenCalledWith('signIn', { authorizeUrl: AUTHORIZE_URL })
      expect(decision).toEqual({ kind: 'navigated' })
      expect(replace).toHaveBeenCalledWith('/tasks')
      expect(sessionStorage.getItem('oidc-login')).toBeNull() // the unused PKCE transaction is gone
    })

    it('falls back to the browser path when the cookie does not refresh', async () => {
      window.sapilonNative = { platform: 'ios', version: '2', call: vi.fn(async () => ({ session: 'cookie' })) }
      const replace = stubLocation()

      const decision = await startLogin(async () => ({ data: { authorizeUrl: AUTHORIZE_URL, state: 's' } }))

      expect(decision).toEqual({ kind: 'redirect', authorizeUrl: AUTHORIZE_URL })
      expect(replace).not.toHaveBeenCalled()
    })

    function stubLocation() {
      const replace = vi.fn()
      vi.stubGlobal('location', { origin: window.location.origin, pathname: '/tasks', search: '', hash: '', replace })
      return replace
    }

    it('loads the callback from the system sheet into this tab, keeping the verifier here', async () => {
      const callbackUrl = `${window.location.origin}/login-callback?code=abc&state=s`
      window.sapilonNative = { platform: 'ios', version: '1', call: vi.fn(async () => ({ callbackUrl })) }
      const replace = stubLocation()

      const decision = await startLogin(async () => ({ data: { authorizeUrl: AUTHORIZE_URL, state: 's' } }))

      expect(decision).toEqual({ kind: 'navigated' })
      expect(replace).toHaveBeenCalledWith(callbackUrl)
      expect(JSON.parse(sessionStorage.getItem('oidc-login')!)).toMatchObject({ state: 's' })
    })

    it('navigates as in a browser when the shell answers null', async () => {
      window.sapilonNative = { platform: 'ios', version: '1', call: vi.fn(async () => null) }
      const replace = stubLocation()

      const decision = await startLogin(async () => ({ data: { authorizeUrl: AUTHORIZE_URL, state: 's' } }))

      expect(decision).toEqual({ kind: 'redirect', authorizeUrl: AUTHORIZE_URL })
      expect(replace).not.toHaveBeenCalled()
    })

    it('ignores a callback on another origin', async () => {
      window.sapilonNative = {
        platform: 'ios',
        version: '1',
        call: vi.fn(async () => ({ callbackUrl: 'https://evil.example/login-callback?code=abc' })),
      }
      const replace = stubLocation()

      const decision = await startLogin(async () => ({ data: { authorizeUrl: AUTHORIZE_URL, state: 's' } }))

      expect(decision).toEqual({ kind: 'redirect', authorizeUrl: AUTHORIZE_URL })
      expect(replace).not.toHaveBeenCalled()
    })
  })

  it('reports a failed exchange instead of storing nothing silently', async () => {
    await startLogin(async () => ({ data: { authorizeUrl: AUTHORIZE_URL, state: 's' } }))
    const exchange = vi.fn().mockResolvedValue({ error: { status: 401, message: 'Sign-in could not be completed.' } })
    await expect(completeLogin(exchange, '?code=abc&state=s')).rejects.toThrow(/Sign-in could not be completed/)
  })
})

describe('oidc login under a path (RFC 0117 §7)', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('returns to the app’s own base, and a legacy exchange lands on it', async () => {
    vi.resetModules()
    vi.stubEnv('BASE_URL', '/studio/')
    sessionStorage.clear()
    window.history.replaceState(null, '', '/studio/p/acme/dashboard')
    const { startLogin: start, completeLogin: complete } = await import('./oidc-login')

    let back = ''
    await start(async (query) => {
      back = query.back
      return { data: { authorizeUrl: AUTHORIZE_URL, state: 'nonce..pkce' } }
    })
    expect(back).toBe(`${location.origin}/studio/`)

    const exchange = vi.fn().mockResolvedValue({ data: { token: 'bearer' } })
    await expect(complete(exchange, '?code=abc&state=nonce..pkce')).resolves.toEqual({
      token: 'bearer',
      returnTo: '/studio/p/acme/dashboard',
    })
    await expect(complete(exchange, '?sid=exchange-token')).resolves.toEqual({ token: 'bearer', returnTo: '/studio/' })
  })

  // RFC 0121 §9 — an invite-only app turns away a Google account nobody invited; the person is told why.
  it('shows why the provider refused the sign-in, without redeeming anything', async () => {
    const exchange = vi.fn()
    const search =
      '?error=invalid_request&error_description=PreSignUp+failed+with+error+Sign-up+is+by+invitation+only.+Ask+an+admin+to+invite+you%2C+then+sign+in+again..+'
    await expect(completeLogin(exchange, search)).rejects.toThrow(
      'Sign-up is by invitation only. Ask an admin to invite you, then sign in again.'
    )
    expect(exchange).not.toHaveBeenCalled()
  })

  it('words other refusals plainly', () => {
    expect(refusalMessage('access_denied', null)).toBe('Sign-in was cancelled. Please sign in again.')
    expect(refusalMessage('server_error', '<script>')).toBe('Sign-in failed. Please sign in again.')
  })
})
