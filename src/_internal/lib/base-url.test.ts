import { afterEach, describe, expect, it, vi } from 'vitest'

async function withBaseUrl(base: string) {
  vi.resetModules()
  vi.stubEnv('BASE_URL', base)
  return import('./base-url')
}

afterEach(() => vi.unstubAllEnvs())

describe('base-url (RFC 0117 §7)', () => {
  it('at the root, changes nothing', async () => {
    const { BASE_URL, withBase, baseRouterPath, appPathname } = await withBaseUrl('/')
    expect(BASE_URL).toBe('/')
    expect(withBase('sw.js')).toBe('/sw.js')
    expect(withBase('/favicon.ico')).toBe('/favicon.ico')
    expect(baseRouterPath()).toBe('')
    expect(appPathname('/p/acme/dashboard')).toBe('/p/acme/dashboard')
  })

  it('under a path, resolves files and the router against it', async () => {
    const { BASE_URL, withBase, baseRouterPath } = await withBaseUrl('/studio/')
    expect(BASE_URL).toBe('/studio/')
    expect(withBase('sw.js')).toBe('/studio/sw.js')
    expect(withBase('/favicon.ico')).toBe('/studio/favicon.ico')
    expect(baseRouterPath()).toBe('/studio')
  })

  it('strips the mount from a pathname, and only the mount', async () => {
    const { appPathname } = await withBaseUrl('/studio/')
    expect(appPathname('/studio/login-callback')).toBe('/login-callback')
    expect(appPathname('/studio/p/acme/dashboard')).toBe('/p/acme/dashboard')
    expect(appPathname('/studio')).toBe('/')
    expect(appPathname('/studio/')).toBe('/')
    expect(appPathname('/studios/x')).toBe('/studios/x')
    expect(appPathname('/other')).toBe('/other')
  })
})
