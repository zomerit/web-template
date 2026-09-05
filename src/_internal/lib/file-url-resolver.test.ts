import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFileUrlResolver } from './file-url-resolver'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('createFileUrlResolver', () => {
  it('coalesces calls made in the same tick into one fetchUrls request', async () => {
    const fetchUrls = vi.fn(async (ids: string[]) => Object.fromEntries(ids.map((id) => [id, `https://cdn/${id}`])))
    const resolve = createFileUrlResolver(fetchUrls)

    const results = Promise.all([resolve('a'), resolve('b'), resolve('c')])
    await vi.runAllTimersAsync()

    expect(fetchUrls).toHaveBeenCalledTimes(1)
    expect(fetchUrls).toHaveBeenCalledWith(['a', 'b', 'c'])
    expect(await results).toEqual(['https://cdn/a', 'https://cdn/b', 'https://cdn/c'])
  })

  it('caches a resolved url and does not re-fetch before it expires', async () => {
    const fetchUrls = vi.fn(async (ids: string[]) => Object.fromEntries(ids.map((id) => [id, `https://cdn/${id}`])))
    const resolve = createFileUrlResolver(fetchUrls, { ttlMs: 1000 })

    const first = resolve('a')
    await vi.runAllTimersAsync()
    await first

    await resolve('a')

    expect(fetchUrls).toHaveBeenCalledTimes(1)
  })

  it('re-resolves after the ttl elapses', async () => {
    const fetchUrls = vi.fn(async (ids: string[]) => Object.fromEntries(ids.map((id) => [id, `https://cdn/${id}`])))
    const resolve = createFileUrlResolver(fetchUrls, { ttlMs: 1000 })

    const first = resolve('a')
    await vi.runAllTimersAsync()
    await first

    vi.advanceTimersByTime(1001)

    const second = resolve('a')
    await vi.runAllTimersAsync()
    await second

    expect(fetchUrls).toHaveBeenCalledTimes(2)
  })

  it('resolves to null for an id the server omits, and negative-caches it briefly', async () => {
    const fetchUrls = vi.fn(async () => ({}))
    const resolve = createFileUrlResolver(fetchUrls)

    const first = resolve('missing')
    await vi.runAllTimersAsync()
    expect(await first).toBeNull()

    await resolve('missing')
    expect(fetchUrls).toHaveBeenCalledTimes(1)
  })

  it('resolves to null rather than throwing when fetchUrls rejects', async () => {
    const fetchUrls = vi.fn(async () => {
      throw new Error('network down')
    })
    const resolve = createFileUrlResolver(fetchUrls)

    const first = resolve('a')
    await vi.runAllTimersAsync()
    expect(await first).toBeNull()
  })
})
