import { describe, expect, it } from 'vitest'
import { scrollTopFor, windowRange } from './use-windowed-rows'

describe('windowRange', () => {
  it('draws the rows in view plus the overscan on each side', () => {
    // Rows 100–119 are in view (32px rows, scrolled 3200px, 640px tall).
    expect(windowRange({ count: 5000, rowHeight: 32, viewportTop: 3200, viewportHeight: 640 })).toEqual({
      start: 90,
      end: 130,
    })
  })

  it('clamps at both ends of the list', () => {
    expect(windowRange({ count: 5000, rowHeight: 32, viewportTop: 0, viewportHeight: 640 })).toEqual({
      start: 0,
      end: 30,
    })
    expect(windowRange({ count: 50, rowHeight: 32, viewportTop: 1500, viewportHeight: 640 })).toEqual({
      start: 36,
      end: 50,
    })
  })

  it('reads a list that starts below the viewport’s top', () => {
    // The list starts 200px down: only 440px of it is in view.
    expect(windowRange({ count: 5000, rowHeight: 40, viewportTop: -200, viewportHeight: 640, overscan: 0 })).toEqual({
      start: 0,
      end: 11,
    })
  })

  it('handles an empty list and a zero row height', () => {
    expect(windowRange({ count: 0, rowHeight: 32, viewportTop: 0, viewportHeight: 640 })).toEqual({ start: 0, end: 0 })
    expect(windowRange({ count: 10, rowHeight: 0, viewportTop: 0, viewportHeight: 5 }).end).toBeLessThanOrEqual(10)
  })

  it('scrolled past the end still draws the last rows', () => {
    const range = windowRange({ count: 100, rowHeight: 32, viewportTop: 99_999, viewportHeight: 640 })
    expect(range.end).toBe(100)
    expect(range.start).toBeLessThanOrEqual(100)
  })
})

describe('scrollTopFor', () => {
  const base = { rowHeight: 32, listOffset: 100, scrollTop: 1000, viewportHeight: 320 }

  it('leaves a row already in view', () => {
    expect(scrollTopFor({ ...base, index: 30 })).toBeNull()
  })

  it('aligns a row above the viewport to its top', () => {
    expect(scrollTopFor({ ...base, index: 10 })).toBe(100 + 320)
  })

  it('aligns a row below the viewport to its bottom', () => {
    expect(scrollTopFor({ ...base, index: 50 })).toBe(100 + 51 * 32 - 320)
  })
})
