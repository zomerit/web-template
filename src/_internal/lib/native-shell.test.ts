import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  haptic,
  isNativeShell,
  nativeInfo,
  notifyNativeBooting,
  notifyNativeReady,
  notifyNativeSignedOut,
  onNative,
  openExternal,
  requestAppReview,
  resetHapticThrottle,
  share,
  signInNatively,
} from './native-shell'

function installShell(call: (method: string, params?: object) => Promise<unknown>, version = '1') {
  window.sapilonNative = { platform: 'ios', version, call: vi.fn(call) }
  return (window.sapilonNative as { call: ReturnType<typeof vi.fn> }).call
}

describe('native shell bridge', () => {
  afterEach(() => {
    delete window.sapilonNative
    vi.restoreAllMocks()
    resetHapticThrottle()
  })

  it('is absent in a browser, and every helper does the browser thing', async () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)

    expect(isNativeShell()).toBe(false)
    expect(() => haptic('success')).not.toThrow()
    openExternal('https://example.com/terms.pdf')
    expect(open).toHaveBeenCalledWith('https://example.com/terms.pdf', '_blank', 'noopener')
    await expect(signInNatively('https://auth.example.com/authorize')).resolves.toBeNull()
  })

  it('ignores a global that does not have the bridge shape', () => {
    window.sapilonNative = { platform: 'android', version: '1', call: () => Promise.resolve() }
    expect(isNativeShell()).toBe(false)
    window.sapilonNative = { platform: 'ios', version: '1' }
    expect(isNativeShell()).toBe(false)
  })

  it('sends haptics and external links to the shell, swallowing a rejection', async () => {
    const call = installShell(() => Promise.reject(new Error('unsupported')))
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)

    expect(isNativeShell()).toBe(true)
    haptic('warning')
    expect(call).toHaveBeenCalledWith('haptic', { kind: 'warning' })

    openExternal('mailto:hi@example.com')
    expect(call).toHaveBeenCalledWith('openExternal', { url: 'mailto:hi@example.com' })
    // An older shell without the method: the page still gets the link out.
    await vi.waitFor(() => expect(open).toHaveBeenCalledWith('mailto:hi@example.com', '_blank', 'noopener'))
  })

  it('returns the callback URL from the system sheet', async () => {
    const call = installShell(async () => ({ callbackUrl: 'https://app.example.com/login-callback?code=c&state=s' }))

    await expect(signInNatively('https://auth.example.com/authorize')).resolves.toEqual({
      callbackUrl: 'https://app.example.com/login-callback?code=c&state=s',
    })
    expect(call).toHaveBeenCalledWith('signIn', { authorizeUrl: 'https://auth.example.com/authorize' })
  })

  it('means "carry on in the page" for a cancel, an unsupported method or a malformed answer', async () => {
    installShell(async () => null)
    await expect(signInNatively('https://a/')).resolves.toBeNull()

    installShell(() => Promise.reject(new Error('unsupported')))
    await expect(signInNatively('https://a/')).resolves.toBeNull()

    installShell(async () => ({ callbackUrl: 42 }))
    await expect(signInNatively('https://a/')).resolves.toBeNull()
  })

  describe('contract 2 (RFC 0135)', () => {
    it('reads a cookie sign-in from the app’s own screen', async () => {
      installShell(async () => ({ session: 'cookie' }), '2')
      await expect(signInNatively('https://a/')).resolves.toEqual({ session: 'cookie' })
    })

    it('collapses haptics closer than 50 ms, and maps new kinds for a contract-1 shell', () => {
      const call = installShell(async () => null, '1')
      haptic('selection', 1000)
      haptic('success', 1010)
      expect(call).toHaveBeenCalledTimes(1)
      expect(call).toHaveBeenCalledWith('haptic', { kind: 'light' })
      haptic('rigid', 1100)
      expect(call).toHaveBeenLastCalledWith('haptic', { kind: 'medium' })
    })

    it('sends the new kinds as they are to a contract-2 shell', () => {
      const call = installShell(async () => null, '2')
      haptic('selection', 5000)
      expect(call).toHaveBeenCalledWith('haptic', { kind: 'selection' })
    })

    it('sends lifecycle signals only to a contract-2 shell', () => {
      const v1 = installShell(async () => null, '1')
      notifyNativeBooting()
      notifyNativeReady()
      notifyNativeSignedOut()
      requestAppReview()
      expect(v1).not.toHaveBeenCalled()

      const v2 = installShell(async () => null, '2')
      notifyNativeBooting()
      notifyNativeReady()
      notifyNativeSignedOut()
      requestAppReview()
      expect(v2.mock.calls.map(([method]) => method)).toEqual(['booting', 'ready', 'signedOut', 'requestReview'])
    })

    it('shares through the app, then the browser, then the clipboard', async () => {
      installShell(async () => ({ completed: true }), '2')
      await expect(share({ url: 'https://x/1' })).resolves.toBe(true)

      delete window.sapilonNative
      const writeText = vi.fn(async () => {})
      vi.stubGlobal('navigator', { clipboard: { writeText } })
      await expect(share({ url: 'https://x/2' })).resolves.toBe(false)
      expect(writeText).toHaveBeenCalledWith('https://x/2')
      vi.unstubAllGlobals()
    })

    it('subscribes to shell events, and is inert in a browser', () => {
      const handler = vi.fn()
      expect(onNative('appState', handler)).toBeTypeOf('function')
      const off = vi.fn()
      const on = vi.fn(() => off)
      window.sapilonNative = { platform: 'ios', version: '2', call: vi.fn(), on }
      onNative('openUrl', handler)()
      expect(on).toHaveBeenCalledWith('openUrl', handler)
      expect(off).toHaveBeenCalled()
    })

    it('reads what the app is, with a safe channel', async () => {
      installShell(async () => ({ version: '2', appVersion: '1.1', build: '14', webHost: 'x', channel: 'nope' }), '2')
      await expect(nativeInfo()).resolves.toMatchObject({ appVersion: '1.1', build: '14', channel: 'development' })
    })
  })
})
