import { afterEach, describe, expect, it, vi } from 'vitest'
import { isPhoneLandscape, PHONE_LANDSCAPE_QUERY, lockPortrait } from './portrait-lock'

function stubMatchMedia(matches: boolean) {
  const spy = vi.fn(
    (media: string) => ({ matches, media, addEventListener: () => {}, removeEventListener: () => {} }) as never
  )
  vi.stubGlobal('matchMedia', spy)
  window.matchMedia = spy as unknown as typeof window.matchMedia
  return spy
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('PHONE_LANDSCAPE_QUERY', () => {
  // The three clauses together are what keeps tablets and laptops out of the gate: drop the
  // height or the pointer clause and an iPad in landscape, or a short desktop window, is covered.
  it('asks for a landscape, short, touch-driven screen', () => {
    expect(PHONE_LANDSCAPE_QUERY).toContain('(orientation: landscape)')
    expect(PHONE_LANDSCAPE_QUERY).toContain('(max-height: 600px)')
    expect(PHONE_LANDSCAPE_QUERY).toContain('(pointer: coarse)')
  })
})

describe('isPhoneLandscape', () => {
  it('reports what the query matches', () => {
    const spy = stubMatchMedia(true)
    expect(isPhoneLandscape()).toBe(true)
    expect(spy).toHaveBeenCalledWith(PHONE_LANDSCAPE_QUERY)
  })

  it('is false when the query does not match', () => {
    stubMatchMedia(false)
    expect(isPhoneLandscape()).toBe(false)
  })
})

describe('lockPortrait', () => {
  it('asks the Screen Orientation API for portrait', () => {
    const lock = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('screen', { orientation: { lock } })
    lockPortrait()
    expect(lock).toHaveBeenCalledWith('portrait')
  })

  // A refusal is the normal case in a browser tab (and on all of iOS) — it is precisely when
  // OrientationGate takes over, so it must never surface as an unhandled rejection or a throw.
  it('swallows a rejected lock', async () => {
    const lock = vi.fn().mockRejectedValue(new Error('NotSupportedError'))
    vi.stubGlobal('screen', { orientation: { lock } })
    expect(() => lockPortrait()).not.toThrow()
    await Promise.resolve()
  })

  it('swallows a synchronous throw', () => {
    vi.stubGlobal('screen', {
      orientation: {
        lock: () => {
          throw new Error('NotSupportedError')
        },
      },
    })
    expect(() => lockPortrait()).not.toThrow()
  })

  it('does nothing where the API is absent', () => {
    vi.stubGlobal('screen', {})
    expect(() => lockPortrait()).not.toThrow()
  })
})
