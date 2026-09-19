import { afterEach, describe, expect, it, vi } from 'vitest'
import { haptic, isNativeShell, openExternal, signInNatively } from './native-shell'

function installShell(call: (method: string, params?: object) => Promise<unknown>) {
  window.sapilonNative = { platform: 'ios', version: '1', call: vi.fn(call) }
  return (window.sapilonNative as { call: ReturnType<typeof vi.fn> }).call
}

describe('native shell bridge', () => {
  afterEach(() => {
    delete window.sapilonNative
    vi.restoreAllMocks()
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
})
