import { describe, expect, it } from 'vitest'
import { foldSlices, niceTicks, scaleLinear, seriesColor } from './chart-math'

describe('niceTicks', () => {
  it('lands on round numbers and always includes zero', () => {
    expect(niceTicks(0, 87)).toEqual([0, 25, 50, 75, 100])
    expect(niceTicks(12, 48)).toEqual([0, 20, 40, 60])
    expect(niceTicks(-30, 70)).toEqual([-50, -25, 0, 25, 50, 75])
  })

  it('gives an all-zero domain a usable axis', () => {
    expect(niceTicks(0, 0)).toEqual([0, 1])
  })
})

describe('scaleLinear', () => {
  it('maps the domain onto the range, inverted for a y axis', () => {
    const y = scaleLinear(0, 100, 200, 0)
    expect(y(0)).toBe(200)
    expect(y(50)).toBe(100)
  })
})

describe('series colours', () => {
  it('follow the slot order and never cycle', () => {
    expect(seriesColor(0)).toBe('var(--color-chart-1)')
    expect(seriesColor(5)).toBe('var(--color-chart-6)')
    expect(seriesColor(9)).toBe('var(--color-chart-6)')
  })
})

describe('foldSlices', () => {
  it('folds slices past the sixth into Other, keeping the largest', () => {
    const data = [10, 9, 8, 7, 6, 5, 4, 3].map((v, i) => ({ name: `s${i}`, n: v }))
    const slices = foldSlices(data, 'name', 'n')
    expect(slices.map((s) => s.label)).toEqual(['s0', 's1', 's2', 's3', 's4', 'Other'])
    expect(slices[5].value).toBe(12)
  })

  it('drops empty slices', () => {
    expect(
      foldSlices(
        [
          { name: 'a', n: 0 },
          { name: 'b', n: 3 },
        ],
        'name',
        'n'
      )
    ).toEqual([{ label: 'b', value: 3 }])
  })
})
