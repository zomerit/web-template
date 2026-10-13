import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./session-token', () => ({
  // header.{"acc":"acc-1"}.signature
  getToken: () => `x.${btoa(JSON.stringify({ acc: 'acc-1' }))}.y`,
}))
vi.mock('./session-refresh', () => ({ getApiBase: () => '/api' }))

import { apiTourProgress, memoryTourProgress, type TourProgress } from './tour-progress'

const COPY = 'tour:progress:acc-1'
const PENDING = 'tour:progress:acc-1:pending'

function row(tourId: string, updatedAt: string, status: TourProgress['status'] = 'completed'): TourProgress {
  return { tourId, version: 1, status, step: 'last', variant: 'desktop', updatedAt }
}

async function flushAll() {
  for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 0))
}

type Call = { url: string; method: string; body?: unknown }

function mockFetch(handler: (call: Call) => { ok: boolean; json?: unknown } | Promise<never>) {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const call = { url, method: init?.method ?? 'GET', body: init?.body ? JSON.parse(String(init.body)) : undefined }
      calls.push(call)
      const result = await handler(call)
      return { ok: result.ok, json: async () => result.json }
    })
  )
  return calls
}

beforeEach(() => localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

describe('apiTourProgress', () => {
  it('load merges api rows with pending local ones, newest wins, and flushes the pending', async () => {
    localStorage.setItem(PENDING, JSON.stringify([row('home-first-run', '2026-10-13T10:00:00Z', 'skipped')]))
    const calls = mockFetch(({ method }) =>
      method === 'GET'
        ? {
            ok: true,
            json: {
              items: [row('home-first-run', '2026-10-12T10:00:00Z'), row('users-page', '2026-10-01T00:00:00Z')],
            },
          }
        : { ok: true }
    )
    const rows = await apiTourProgress().load()
    expect(rows.find((r) => r.tourId === 'home-first-run')?.status).toBe('skipped')
    expect(rows.map((r) => r.tourId).sort()).toEqual(['home-first-run', 'users-page'])
    await flushAll()
    expect(calls.some((c) => c.method === 'PUT' && c.url === '/api/tours/progress/home-first-run')).toBe(true)
    expect(localStorage.getItem(PENDING)).toBeNull()
  })

  it('save writes locally, then PUTs without updatedAt', async () => {
    const calls = mockFetch(() => ({ ok: true }))
    apiTourProgress().save({ tourId: 'users-page', version: 2, status: 'started', step: 'open', variant: 'mobile' })
    expect(JSON.parse(localStorage.getItem(COPY)!)[0]).toMatchObject({ tourId: 'users-page', status: 'started' })
    await flushAll()
    expect(calls[0]).toEqual({
      url: '/api/tours/progress/users-page',
      method: 'PUT',
      body: { version: 2, status: 'started', step: 'open', variant: 'mobile' },
    })
    expect(localStorage.getItem(PENDING)).toBeNull()
  })

  it('a failed PUT stays pending, and the local copy answers load while the api is down', async () => {
    mockFetch(() => Promise.reject(new Error('offline')))
    const store = apiTourProgress()
    store.save({ tourId: 'users-page', version: 1, status: 'completed', step: 'roles', variant: 'desktop' })
    await flushAll()
    expect(JSON.parse(localStorage.getItem(PENDING)!)).toHaveLength(1)
    const rows = await store.load()
    expect(rows).toEqual([expect.objectContaining({ tourId: 'users-page', status: 'completed' })])

    const calls = mockFetch(({ method }) => (method === 'GET' ? { ok: true, json: { items: [] } } : { ok: true }))
    await store.load()
    await flushAll()
    expect(calls.filter((c) => c.method === 'PUT')).toHaveLength(1)
    expect(localStorage.getItem(PENDING)).toBeNull()
  })
})

describe('memoryTourProgress', () => {
  it('round-trips', async () => {
    const store = memoryTourProgress([row('a', '2026-01-01T00:00:00Z')])
    store.save({ tourId: 'b', version: 1, status: 'declined', step: null, variant: 'desktop' })
    expect((await store.load()).map((r) => r.tourId).sort()).toEqual(['a', 'b'])
  })
})
