import { describe, expect, it, vi } from 'vitest'
import { isCurrentUpgradeNotice, readUpgradeNotice } from './upgrade-notice'

const NOW = Date.parse('2026-11-14T10:00:00Z')
const minutesAgo = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString()

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

describe('isCurrentUpgradeNotice', () => {
  it('accepts a notice written a moment ago', () => {
    expect(isCurrentUpgradeNotice({ startedAt: minutesAgo(1) }, NOW)).toBe(true)
  })

  it('ignores a notice a dead publish left behind', () => {
    expect(isCurrentUpgradeNotice({ startedAt: minutesAgo(16) }, NOW)).toBe(false)
  })

  it('allows for a device clock that runs behind the publisher', () => {
    expect(isCurrentUpgradeNotice({ startedAt: minutesAgo(-2) }, NOW)).toBe(true)
    expect(isCurrentUpgradeNotice({ startedAt: minutesAgo(-60) }, NOW)).toBe(false)
  })

  it.each([null, 'upgrading', {}, { startedAt: 12 }, { startedAt: 'soon' }])('ignores %j', (body) => {
    expect(isCurrentUpgradeNotice(body, NOW)).toBe(false)
  })
})

describe('readUpgradeNotice', () => {
  it("reads the notice beside the app's own files, uncached", async () => {
    const fetchFn = vi.fn().mockResolvedValue(json({ startedAt: new Date().toISOString() }))
    await expect(readUpgradeNotice(fetchFn)).resolves.toBe(true)
    expect(fetchFn).toHaveBeenCalledWith('/upgrade.json', { cache: 'no-store' })
  })

  it('reads no notice when the file is missing', async () => {
    const fetchFn = vi.fn().mockResolvedValue(new Response('AccessDenied', { status: 403 }))
    await expect(readUpgradeNotice(fetchFn)).resolves.toBe(false)
  })

  // Vite's dev server, and any SPA fallback, answer an unknown path with index.html and a 200.
  it('reads no notice from an HTML answer', async () => {
    const html = new Response('<!doctype html>', { status: 200, headers: { 'content-type': 'text/html' } })
    await expect(readUpgradeNotice(vi.fn().mockResolvedValue(html))).resolves.toBe(false)
  })

  it('reads no notice when the request fails or the body is not JSON', async () => {
    await expect(readUpgradeNotice(vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))).resolves.toBe(false)
    const broken = new Response('{', { status: 200, headers: { 'content-type': 'application/json' } })
    await expect(readUpgradeNotice(vi.fn().mockResolvedValue(broken))).resolves.toBe(false)
  })
})
