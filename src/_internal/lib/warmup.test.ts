import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './api-error'
import { useConnectivityStore } from '../store/connectivity'
import { useWarmupStore, WARMUP_IDLE_MS } from '../store/warmup'
import { installWarmupOnResume, subscribeWaking, trackWarmup } from './warmup'

function deferred() {
  let resolve!: (response: Response) => void
  let reject!: (err: unknown) => void
  const promise = new Promise<Response>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

const coldRequests = () => useWarmupStore.getState().coldRequests

describe('warmup tracking', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useWarmupStore.setState({ lastAnsweredAt: null, coldRequests: 0, epoch: 0 })
    useConnectivityStore.setState({ down: false, lastError: null, lastAttemptAt: null, retryNonce: 0 })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  describe('trackWarmup', () => {
    it('counts the first call of a session as cold until the server answers', async () => {
      const call = deferred()
      const tracked = trackWarmup(() => call.promise)
      expect(coldRequests()).toBe(1)

      call.resolve(new Response(null, { status: 404 }))
      await tracked
      expect(coldRequests()).toBe(0)
      expect(useWarmupStore.getState().lastAnsweredAt).not.toBeNull()
    })

    it('does not count a call to a server that answered recently', async () => {
      await trackWarmup(async () => new Response(null, { status: 200 }))
      const call = deferred()
      void trackWarmup(() => call.promise)
      expect(coldRequests()).toBe(0)
    })

    it('counts a call as cold again after the idle window', async () => {
      await trackWarmup(async () => new Response(null, { status: 200 }))
      vi.advanceTimersByTime(WARMUP_IDLE_MS)
      void trackWarmup(() => deferred().promise)
      expect(coldRequests()).toBe(1)
    })

    it('treats a gateway 504 or a thrown fetch as no answer', async () => {
      await trackWarmup(async () => new Response(null, { status: 504 }))
      expect(useWarmupStore.getState().lastAnsweredAt).toBeNull()

      const failed = deferred()
      const tracked = trackWarmup(() => failed.promise)
      failed.reject(new TypeError('Failed to fetch'))
      await expect(tracked).rejects.toThrow('Failed to fetch')
      expect(coldRequests()).toBe(0)
      expect(useWarmupStore.getState().lastAnsweredAt).toBeNull()
    })

    it('clears every cold call once any one of them is answered', async () => {
      const slow = deferred()
      const fast = deferred()
      const slowTracked = trackWarmup(() => slow.promise)
      const fastTracked = trackWarmup(() => fast.promise)
      expect(coldRequests()).toBe(2)

      fast.resolve(new Response(null, { status: 200 }))
      await fastTracked
      expect(coldRequests()).toBe(0)

      // The stale call settling later must not eat into a newer cold call's count.
      vi.advanceTimersByTime(WARMUP_IDLE_MS)
      void trackWarmup(() => deferred().promise)
      slow.reject(new TypeError('Failed to fetch'))
      await expect(slowTracked).rejects.toThrow()
      expect(coldRequests()).toBe(1)
    })
  })

  describe('subscribeWaking', () => {
    it('announces only after the show delay, and stays up for the minimum', async () => {
      const listener = vi.fn()
      const stop = subscribeWaking(listener, { showDelayMs: 800, minVisibleMs: 600 })
      const call = deferred()
      const tracked = trackWarmup(() => call.promise)

      vi.advanceTimersByTime(799)
      expect(listener).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1)
      expect(listener).toHaveBeenLastCalledWith(true)

      call.resolve(new Response(null, { status: 200 }))
      await tracked
      vi.advanceTimersByTime(599)
      expect(listener).toHaveBeenCalledTimes(1)
      vi.advanceTimersByTime(1)
      expect(listener).toHaveBeenLastCalledWith(false)
      stop()
    })

    it('never announces a cold call that answers within the delay', async () => {
      const listener = vi.fn()
      const stop = subscribeWaking(listener, { showDelayMs: 800, minVisibleMs: 600 })
      const call = deferred()
      const tracked = trackWarmup(() => call.promise)

      vi.advanceTimersByTime(500)
      call.resolve(new Response(null, { status: 200 }))
      await tracked
      vi.advanceTimersByTime(2000)
      expect(listener).not.toHaveBeenCalled()
      stop()
    })
  })

  describe('installWarmupOnResume', () => {
    it('probes /api/health when the tab regains focus after the idle window', async () => {
      const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }))
      vi.stubGlobal('fetch', fetchMock)
      const uninstall = installWarmupOnResume()

      await trackWarmup(async () => new Response(null, { status: 200 }))
      window.dispatchEvent(new Event('focus'))
      expect(fetchMock).not.toHaveBeenCalled()

      vi.advanceTimersByTime(WARMUP_IDLE_MS)
      window.dispatchEvent(new Event('focus'))
      document.dispatchEvent(new Event('visibilitychange'))
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(fetchMock).toHaveBeenCalledWith('/api/health')
      uninstall()
    })

    it('leaves probing to the connectivity gate while the api is down, and to boot before any answer', async () => {
      const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }))
      vi.stubGlobal('fetch', fetchMock)
      const uninstall = installWarmupOnResume()

      window.dispatchEvent(new Event('focus'))
      expect(fetchMock).not.toHaveBeenCalled()

      await trackWarmup(async () => new Response(null, { status: 200 }))
      vi.advanceTimersByTime(WARMUP_IDLE_MS)
      useConnectivityStore.getState().apiFailed(new ApiError('NETWORK_ERROR', 'down', 'environmental'))
      window.dispatchEvent(new Event('focus'))
      expect(fetchMock).not.toHaveBeenCalled()
      uninstall()
    })
  })
})
