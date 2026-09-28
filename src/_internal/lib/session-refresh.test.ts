import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { configureSessionRefresh, refreshSession } from './session-refresh'
import { getToken } from './session-token'

const tokenResponse = (token: string) => new Response(JSON.stringify({ token }), { status: 200 })

describe('refreshSession', () => {
  beforeEach(() => {
    localStorage.clear()
    configureSessionRefresh('/api')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('trades the refresh cookie for a new token and stores it', async () => {
    const fetchMock = vi.fn().mockResolvedValue(tokenResponse('fresh'))
    vi.stubGlobal('fetch', fetchMock)

    expect(await refreshSession()).toBe('fresh')
    expect(getToken()).toBe('fresh')
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/refresh', { method: 'POST', credentials: 'same-origin' })
  })

  it('returns null when the api refuses, or cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('nope', { status: 401 })))
    expect(await refreshSession()).toBeNull()

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    expect(await refreshSession()).toBeNull()
    expect(getToken()).toBeUndefined()
  })

  it('shares one refresh among the calls that ask at once', async () => {
    const fetchMock = vi.fn().mockResolvedValue(tokenResponse('fresh'))
    vi.stubGlobal('fetch', fetchMock)

    const results = await Promise.all([refreshSession(), refreshSession(), refreshSession()])
    expect(results).toEqual(['fresh', 'fresh', 'fresh'])
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('does nothing under dev sign-in', async () => {
    vi.stubEnv('VITE_DEV_BYPASS_AUTH', 'true')
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    expect(await refreshSession()).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
