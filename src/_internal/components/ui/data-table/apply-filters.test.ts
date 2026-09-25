import { describe, expect, it } from 'vitest'
import { applyFilters } from './apply-filters'
import type { FilterField } from './types'

type Row = { id: string; name: string; tags: string[]; amount: number; at: number }

const day = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime()

const ROWS: Row[] = [
  { id: '1', name: 'Invoice Alpha', tags: ['paid'], amount: 10, at: day(2026, 3, 2) },
  { id: '2', name: 'Receipt Bravo', tags: ['open', 'late'], amount: 250, at: day(2026, 3, 9) },
  { id: '3', name: 'Invoice Charlie', tags: ['open'], amount: 40, at: day(2026, 4, 1) },
]

const ids = (rows: Row[]) => rows.map((r) => r.id)
const field = (key: string, type: FilterField['type']): FilterField => ({ key, label: key, type })

describe('applyFilters', () => {
  it('returns every row when no filter is set', () => {
    expect(applyFilters(ROWS, [field('name', 'text')], {})).toBe(ROWS)
  })

  it('matches text case-insensitively, and selects against scalar or array cells', () => {
    expect(ids(applyFilters(ROWS, [field('name', 'text')], { name: 'invoice' }))).toEqual(['1', '3'])
    expect(ids(applyFilters(ROWS, [field('tags', 'select')], { tags: 'late' }))).toEqual(['2'])
    expect(ids(applyFilters(ROWS, [field('tags', 'multi-select')], { tags: ['paid', 'late'] }))).toEqual(['1', '2'])
  })

  it('bounds number ranges inclusively and combines filters with AND', () => {
    const fields = [field('amount', 'number-range'), field('name', 'text')]
    expect(ids(applyFilters(ROWS, fields, { amount: { min: 10, max: 40 } }))).toEqual(['1', '3'])
    expect(ids(applyFilters(ROWS, fields, { amount: { min: 10, max: 40 }, name: 'charlie' }))).toEqual(['3'])
  })

  it('matches dates by local day, ranges by whole days, and weeks by seven days from the start', () => {
    expect(ids(applyFilters(ROWS, [field('at', 'date')], { at: day(2026, 3, 9, 0) }))).toEqual(['2'])
    expect(
      ids(applyFilters(ROWS, [field('at', 'date-range')], { at: { from: day(2026, 3, 2, 0), to: day(2026, 3, 9, 0) } }))
    ).toEqual(['1', '2'])
    expect(
      ids(
        applyFilters(ROWS, [field('at', 'date-time-range')], {
          at: { from: day(2026, 3, 2, 0), to: day(2026, 3, 9, 0) },
        })
      )
    ).toEqual(['1'])
    expect(ids(applyFilters(ROWS, [field('at', 'week')], { at: day(2026, 3, 8, 0) }))).toEqual(['2'])
  })
})
