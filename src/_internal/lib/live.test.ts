import { renderHook, act, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ on: true }))
vi.mock('./session-token', () => ({ getToken: () => 'tok', isServiceOn: () => state.on }))
vi.mock('./session-refresh', () => ({ getApiBase: () => '/api' }))

import { resetLiveForTests, subscribe, useLive } from './live'

class FakeSocket {
  static all: FakeSocket[] = []
  static OPEN = 1
  readyState = 0
  sent: Record<string, unknown>[] = []
  onopen?: () => void
  onmessage?: (e: { data: string }) => void
  onclose?: () => void
  url: string
  protocols: string[]
  constructor(url: string, protocols: string[]) {
    this.url = url
    this.protocols = protocols
    FakeSocket.all.push(this)
    queueMicrotask(() => {
      this.readyState = 1
      this.onopen?.()
    })
  }
  send(data: string) {
    const message = JSON.parse(data)
    this.sent.push(message)
    if (message.type === 'connection_init') this.receive({ type: 'connection_ack', connectionTimeoutMs: 300000 })
    if (message.type === 'subscribe') this.receive({ type: 'subscribe_success', id: message.id })
  }
  receive(message: unknown) {
    queueMicrotask(() => this.onmessage?.({ data: JSON.stringify(message) }))
  }
  close() {
    this.readyState = 3
    this.onclose?.()
  }
}

const fetchMock = vi.fn()
beforeEach(() => {
  state.on = true
  FakeSocket.all = []
  vi.stubGlobal('WebSocket', FakeSocket)
  fetchMock.mockReset().mockImplementation(async (_url: string, init: RequestInit) => {
    const { channels } = JSON.parse(String(init.body)) as { channels: string[] }
    const allowed = Object.fromEntries(
      channels.filter((c) => c !== 'secret/1').map((c) => [c, c === 'me' ? 'user/a1' : c])
    )
    return new Response(
      JSON.stringify({
        ticket: 't',
        expiresAt: Date.now() + 600_000,
        url: 'ws://localhost/api/_live/socket',
        allowed,
        denied: channels.filter((c) => c === 'secret/1'),
      })
    )
  })
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  resetLiveForTests()
  vi.unstubAllGlobals()
})

describe('live client (RFC 0134 §6)', () => {
  it('shares one connection between subscriptions and delivers events', async () => {
    const seenA: unknown[] = []
    const stopA = subscribe('board/1', (e) => seenA.push(e))
    await waitFor(() => expect(FakeSocket.all).toHaveLength(1))
    const stopB = subscribe('me', () => {})
    const ws = FakeSocket.all[0]
    await waitFor(() =>
      expect(ws.sent.filter((m) => m.type === 'subscribe').map((m) => m.channel)).toEqual([
        '/live/board/1',
        '/live/user/a1',
      ])
    )
    expect(FakeSocket.all).toHaveLength(1)
    const id = ws.sent.find((m) => m.channel === '/live/board/1')!.id
    ws.receive({ type: 'data', id, event: '{"type":"changed"}' })
    await waitFor(() => expect(seenA).toEqual([{ type: 'changed' }]))
    stopA()
    stopB()
  })

  it('reconnects after a drop and asks each subscription to refetch', async () => {
    const onReconnect = vi.fn()
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    subscribe('board/1', () => {}, { onReconnect })
    await vi.waitFor(() => expect(FakeSocket.all[0]?.sent.some((m) => m.type === 'subscribe')).toBe(true))
    FakeSocket.all[0].close()
    await vi.advanceTimersByTimeAsync(1_100)
    await vi.waitFor(() => expect(onReconnect).toHaveBeenCalledTimes(1))
    expect(FakeSocket.all).toHaveLength(2)
    vi.useRealTimers()
  })

  it('reports a denied channel as offline in useLive', async () => {
    const { result } = renderHook(() => useLive('secret/1', () => {}))
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    await waitFor(() => expect(result.current.status).toBe('offline'))
  })

  it('goes live through the hook, and connects nothing while the service is off', async () => {
    const { result, unmount } = renderHook(() => useLive('board/2', () => {}))
    await waitFor(() => expect(result.current.status).toBe('live'))
    unmount()
    resetLiveForTests()
    FakeSocket.all = []
    fetchMock.mockClear()
    state.on = false
    const { result: off } = renderHook(() => useLive('board/2', () => {}))
    await act(async () => {})
    expect(off.current.status).toBe('offline')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
