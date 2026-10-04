import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchWithApiError } from './http-interceptors'

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

afterEach(() => vi.unstubAllGlobals())

describe('read retries', () => {
  it('answers at once to a 503 that carries an app error code', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(503, { code: 'secrets_unavailable', message: 'no' }))
    vi.stubGlobal('fetch', fetchMock)
    const res = await fetchWithApiError(new Request('http://x/api/secrets?projectId=1'))
    expect(res.status).toBe(503)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('still retries a bare gateway 503', async () => {
    vi.useFakeTimers()
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('upstream', { status: 503 }))
      .mockResolvedValue(json(200, {}))
    vi.stubGlobal('fetch', fetchMock)
    const pending = fetchWithApiError(new Request('http://x/api/secrets?projectId=1'))
    await vi.advanceTimersByTimeAsync(600)
    expect((await pending).status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    vi.useRealTimers()
  })
})
