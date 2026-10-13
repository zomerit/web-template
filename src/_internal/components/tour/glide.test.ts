import { describe, expect, it } from 'vitest'
import { distance, glideDuration, glidePath } from './glide'

const viewport = { width: 1280, height: 800 }

describe('glideDuration', () => {
  it('clamps between 450 and 1100 ms', () => {
    expect(glideDuration(0)).toBe(450)
    expect(glideDuration(500)).toBe(650)
    expect(glideDuration(5000)).toBe(1100)
  })
})

describe('glidePath', () => {
  it('starts and ends exactly at from and to', () => {
    const path = glidePath({ x: 100, y: 100 }, { x: 900, y: 600 }, viewport)
    expect(path[0]).toEqual({ x: 100, y: 100 })
    expect(path[path.length - 1]).toEqual({ x: 900, y: 600 })
    expect(path).toHaveLength(25)
  })

  it('bends, but no more than the cap', () => {
    const from = { x: 0, y: 700 }
    const to = { x: 4000, y: 700 }
    const mid = glidePath(from, to, { width: 4000, height: 800 })[12]
    const off = Math.abs(mid.y - 700)
    expect(off).toBeGreaterThan(0)
    // The Bézier's midpoint is half-way to its control point: at most 120 / 2.
    expect(off).toBeLessThanOrEqual(60.0001)
  })

  it('bends towards the centre of the screen', () => {
    // A horizontal line near the bottom: the centre is above it, so the path rises (smaller y).
    const mid = glidePath({ x: 100, y: 750 }, { x: 1100, y: 750 }, viewport)[12]
    expect(mid.y).toBeLessThan(750)
  })

  it('a zero-length glide stays put', () => {
    const path = glidePath({ x: 5, y: 5 }, { x: 5, y: 5 }, viewport)
    expect(Math.max(...path.map((p) => distance(p, { x: 5, y: 5 })))).toBeLessThan(1e-9)
  })
})
