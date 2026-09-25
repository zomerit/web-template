import type { DateRangeValue, FilterField, FilterValue, FilterValues, NumberRange } from './types'

const DAY_MS = 24 * 60 * 60 * 1000
const MINUTE_MS = 60 * 1000

/** A cell value as epoch ms — numbers, `Date`s and parseable date strings — or `null`. */
function toMs(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.getTime()
  if (typeof value === 'string' && value) {
    const ms = Date.parse(value)
    return Number.isNaN(ms) ? null : ms
  }
  return null
}

function startOfDay(ms: number): number {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

function asStrings(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String) : value == null ? [] : [String(value)]
}

function matches(field: FilterField, cell: unknown, filter: FilterValue): boolean {
  switch (field.type) {
    case 'text':
      return String(cell ?? '')
        .toLowerCase()
        .includes(String(filter).toLowerCase())
    case 'select':
      return asStrings(cell).includes(String(filter))
    case 'multi-select': {
      const wanted = filter as string[]
      return wanted.length === 0 || asStrings(cell).some((value) => wanted.includes(value))
    }
    case 'number':
      return cell != null && cell !== '' && Number(cell) === filter
    case 'number-range': {
      const { min, max } = filter as NumberRange
      if (cell == null || cell === '') return false
      const n = Number(cell)
      return (min === undefined || n >= min) && (max === undefined || n <= max)
    }
    case 'date': {
      const ms = toMs(cell)
      return ms !== null && startOfDay(ms) === startOfDay(filter as number)
    }
    case 'date-time': {
      const ms = toMs(cell)
      return ms !== null && Math.floor(ms / MINUTE_MS) === Math.floor((filter as number) / MINUTE_MS)
    }
    case 'date-range': {
      const { from, to } = filter as DateRangeValue
      const ms = toMs(cell)
      if (ms === null) return false
      // Whole days: `to` is the picked day, so the range runs to that day's end.
      return (from === undefined || ms >= startOfDay(from)) && (to === undefined || ms < startOfDay(to) + DAY_MS)
    }
    case 'date-time-range': {
      const { from, to } = filter as DateRangeValue
      const ms = toMs(cell)
      if (ms === null) return false
      // Minute precision: `to` covers its whole picked minute.
      return (from === undefined || ms >= from) && (to === undefined || ms < to + MINUTE_MS)
    }
    case 'week': {
      const ms = toMs(cell)
      const start = startOfDay(filter as number)
      return ms !== null && ms >= start && ms < start + 7 * DAY_MS
    }
  }
}

/**
 * The rows that pass every set filter, matching each field against `row[field.key]`. Used when the
 * table owns its filters; a table given `filterValues` or `onFiltersChange` leaves `data` to the app.
 */
export function applyFilters<Row>(rows: Row[], fields: FilterField[], values: FilterValues): Row[] {
  const active = fields.filter((field) => values[field.key] !== undefined)
  if (active.length === 0) return rows
  return rows.filter((row) =>
    active.every((field) => matches(field, (row as Record<string, unknown>)[field.key], values[field.key]))
  )
}
