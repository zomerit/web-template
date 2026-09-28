import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useConnectivityStore } from '../store/connectivity'
import { ApiError } from './api-error'
import { fetchWithApiError } from './http-interceptors'

const ok = () => new Response('{}', { status: 200 })
const gateway = (status = 503) => new Response(null, { status })

describe('fetchWithApiError', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useConnectivityStore.setState({ down: false, lastError: null, lastAttemptAt: null, retryNonce: 0 })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  // A server starting up answers its first burst of calls through the gateway — which used to
  // flash the "Can't reach the server" takeover on every cold start.
  it('retries a read the gateway answered for, and returns the eventual answer', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(gateway(504))
      .mockResolvedValueOnce(gateway(502))
      .mockResolvedValue(ok())
    vi.stubGlobal('fetch', fetchMock)

    const pending = fetchWithApiError(new Request('http://app.test/api/topics'))
    await vi.runAllTimersAsync()
    const response = await pending

    expect(response.status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(useConnectivityStore.getState().down).toBe(false)
  })

  it('retries a read that could not reach the server at all', async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue(ok())
    vi.stubGlobal('fetch', fetchMock)

    const pending = fetchWithApiError(new Request('http://app.test/api/topics'))
    await vi.runAllTimersAsync()

    expect((await pending).status).toBe(200)
    expect(useConnectivityStore.getState().down).toBe(false)
  })

  it('gives up after its retries and reports the api down', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    vi.stubGlobal('fetch', fetchMock)

    const pending = fetchWithApiError(new Request('http://app.test/api/topics'))
    const settled = expect(pending).rejects.toBeInstanceOf(ApiError)
    await vi.runAllTimersAsync()
    await settled

    expect(fetchMock).toHaveBeenCalledTimes(4)
    expect(useConnectivityStore.getState().down).toBe(true)
  })

  it('hands the last gateway answer back once its retries are spent', async () => {
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(gateway()))
    vi.stubGlobal('fetch', fetchMock)

    const pending = fetchWithApiError(new Request('http://app.test/api/topics'))
    await vi.runAllTimersAsync()

    expect((await pending).status).toBe(503)
    expect(fetchMock).toHaveBeenCalledTimes(4)
  })

  // A mutation that timed out at the gateway may still have landed on the server.
  it('never repeats a mutation', async () => {
    const fetchMock = vi.fn().mockResolvedValue(gateway(504))
    vi.stubGlobal('fetch', fetchMock)

    const pending = fetchWithApiError(new Request('http://app.test/api/topics', { method: 'POST', body: '{}' }))
    await vi.runAllTimersAsync()

    expect((await pending).status).toBe(504)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('does not retry an answer from the api itself', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 500 }))
    vi.stubGlobal('fetch', fetchMock)

    const pending = fetchWithApiError(new Request('http://app.test/api/topics'))
    await vi.runAllTimersAsync()

    expect((await pending).status).toBe(500)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('fetchWithApiError — a lapsed session (RFC 0103)', () => {
  const authed = (method = 'GET') =>
    new Request('http://app.test/api/topics', {
      method,
      headers: { Authorization: 'Bearer stale' },
      ...(method === 'POST' && { body: '{"name":"x"}' }),
    })
  const unauthorized = () => new Response(null, { status: 401 })
  const refreshed = (token = 'fresh') => new Response(JSON.stringify({ token }), { status: 200 })

  beforeEach(() => {
    localStorage.clear()
    useConnectivityStore.setState({ down: false, lastError: null, lastAttemptAt: null, retryNonce: 0 })
  })

  afterEach(() => vi.unstubAllGlobals())

  it('refreshes the session and resends the call with the new token, body and all', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(refreshed())
      .mockResolvedValueOnce(ok())
    vi.stubGlobal('fetch', fetchMock)

    const response = await fetchWithApiError(authed('POST'))

    expect(response.status).toBe(200)
    expect(fetchMock.mock.calls[1][0]).toBe('/api/auth/refresh')
    const resent = fetchMock.mock.calls[2][0] as Request
    expect(resent.headers.get('Authorization')).toBe('Bearer fresh')
    expect(await resent.text()).toBe('{"name":"x"}')
    expect(localStorage.getItem('token')).toBe('fresh')
  })

  it('hands the 401 back when the refresh is refused', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
    vi.stubGlobal('fetch', fetchMock)

    expect((await fetchWithApiError(authed())).status).toBe(401)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('leaves a 401 on a call that carried no token alone', async () => {
    const fetchMock = vi.fn().mockResolvedValue(unauthorized())
    vi.stubGlobal('fetch', fetchMock)

    expect((await fetchWithApiError(new Request('http://app.test/api/auth/session'))).status).toBe(401)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
