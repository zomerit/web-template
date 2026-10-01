import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { disablePush, enablePush, pushSupport } from './push'
import { configureSessionRefresh } from './session-refresh'

// A 65-byte uncompressed P-256 key, base64url — the shape a VAPID public key has.
const PUBLIC_KEY = 'B' + 'A'.repeat(86)

function subscription(endpoint = 'https://push.example.com/d1') {
  return {
    endpoint,
    options: { applicationServerKey: null },
    getKey: () => new Uint8Array([1, 2, 3]).buffer,
    unsubscribe: vi.fn(async () => true),
  }
}

let pushManager: { getSubscription: ReturnType<typeof vi.fn>; subscribe: ReturnType<typeof vi.fn> }
let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  configureSessionRefresh('/api')
  pushManager = { getSubscription: vi.fn(async () => null), subscribe: vi.fn(async () => subscription()) }
  const registration = { pushManager }
  vi.stubGlobal('navigator', {
    ...navigator,
    userAgent: 'Mozilla/5.0 (Macintosh)',
    serviceWorker: { ready: Promise.resolve(registration), getRegistration: async () => registration },
  })
  vi.stubGlobal('PushManager', class {})
  vi.stubGlobal('Notification', { permission: 'granted' })
  fetchMock = vi.fn(async (url: string) =>
    url.endsWith('/push-key')
      ? new Response(JSON.stringify({ publicKey: PUBLIC_KEY }), { status: 200 })
      : new Response(null, { status: 204 })
  )
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => vi.unstubAllGlobals())

describe('pushSupport', () => {
  it('is supported where the browser has Push and Notification', () => {
    expect(pushSupport()).toBe('supported')
  })

  it('asks iPhone Safari to install the app first', () => {
    vi.stubGlobal('PushManager', undefined)
    Reflect.deleteProperty(window, 'PushManager')
    vi.stubGlobal('navigator', { ...navigator, userAgent: 'Mozilla/5.0 (iPhone)', serviceWorker: {} })
    expect(pushSupport()).toBe('needs-install')
  })
})

describe('enablePush', () => {
  it('subscribes with the server key and registers the device with its time zone', async () => {
    expect(await enablePush()).toBe(true)

    expect(pushManager.subscribe).toHaveBeenCalledWith(expect.objectContaining({ userVisibleOnly: true }))
    const [url, init] = fetchMock.mock.calls[1]
    expect(url).toBe('/api/notifications/devices')
    expect(JSON.parse(init.body)).toEqual({
      endpoint: 'https://push.example.com/d1',
      keys: { p256dh: 'AQID', auth: 'AQID' },
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    })
  })

  it('does nothing without permission', async () => {
    vi.stubGlobal('Notification', { permission: 'default' })
    expect(await enablePush()).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('does nothing where the server has no push key', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ publicKey: null }), { status: 200 }))
    expect(await enablePush()).toBe(false)
    expect(pushManager.subscribe).not.toHaveBeenCalled()
  })
})

describe('disablePush', () => {
  it('unregisters the device, then unsubscribes', async () => {
    const current = subscription()
    pushManager.getSubscription.mockResolvedValue(current)
    await disablePush()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/notifications/devices/remove',
      expect.objectContaining({ method: 'POST' })
    )
    expect(current.unsubscribe).toHaveBeenCalled()
  })
})
