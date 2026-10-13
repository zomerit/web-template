import { describe, expect, it } from 'vitest'
import { chooseDock } from './dock'

const viewport = { width: 1280, height: 800 }
const card = { width: 380, height: 200 }
const box = (left: number, top: number, width = 40, height = 30) => ({ left, top, width, height })

describe('chooseDock', () => {
  it('centres with no target', () => {
    expect(chooseDock(null, viewport, card, 'desktop')).toBe('center')
    expect(chooseDock(null, viewport, card, 'mobile')).toBe('center')
  })

  it('on a phone, sits at the bottom unless the target is in the lower half', () => {
    expect(chooseDock(box(10, 100), { width: 375, height: 812 }, card, 'mobile')).toBe('bottom')
    expect(chooseDock(box(10, 760), { width: 375, height: 812 }, card, 'mobile')).toBe('top')
  })

  it('on a computer, takes the corner farthest from the target', () => {
    expect(chooseDock(box(20, 20), viewport, card, 'desktop')).toBe('bottom-right')
    expect(chooseDock(box(1200, 740), viewport, card, 'desktop')).toBe('top-left')
    expect(chooseDock(box(20, 740), viewport, card, 'desktop')).toBe('top-right')
  })

  it('skips a corner the card would cover the target from', () => {
    // A target filling the right two-thirds: the right corners would cover it, so the card goes
    // left — bottom before top, since both are as far.
    const wide = { left: 420, top: 0, width: 860, height: 800 }
    expect(chooseDock(wide, viewport, card, 'desktop')).toBe('bottom-left')
    // Same, but reaching the bottom-left too: only the top-left stays clear.
    const ell = { left: 0, top: 260, width: 1280, height: 540 }
    expect(chooseDock(ell, viewport, card, 'desktop')).toMatch(/^top-/)
  })

  it('falls back to the farthest corner when every corner overlaps', () => {
    const everything = { left: 0, top: 0, width: 1280, height: 800 }
    expect(chooseDock(everything, viewport, card, 'desktop')).toBe('bottom-right')
  })
})
