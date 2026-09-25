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
