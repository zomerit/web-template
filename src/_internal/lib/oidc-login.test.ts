import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { completeLogin, createPkcePair, startLogin } from './oidc-login'

const AUTHORIZE_URL = 'https://auth.example.com/oauth2/authorize?client_id=x'

async function sha256base64url(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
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
      expect(query.back).toBe(`${location.origin}/tasks`)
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

  it('reports a failed exchange instead of storing nothing silently', async () => {
    await startLogin(async () => ({ data: { authorizeUrl: AUTHORIZE_URL, state: 's' } }))
    const exchange = vi.fn().mockResolvedValue({ error: { status: 401, message: 'Sign-in could not be completed.' } })
    await expect(completeLogin(exchange, '?code=abc&state=s')).rejects.toThrow(/Sign-in could not be completed/)
  })
})
