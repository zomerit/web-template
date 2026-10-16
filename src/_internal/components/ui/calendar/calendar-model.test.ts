import { describe, expect, it } from 'vitest'
import { eventsIn, layoutDay, rangeOf, resizeEvent, shiftEvent, stepAnchor, visibleDays } from './calendar-model'

const TZ = 'Europe/Berlin'
const at = (iso: string) => new Date(iso)
const ev = (id: string, start: string, end: string) => ({ id, title: id, start: at(start), end: at(end) })

describe('visibleDays', () => {
  it('fills whole weeks around a month, from the week start', () => {
    const days = visibleDays('month', at('2026-10-16T10:00:00Z'), TZ, 1)
    expect(days[0]).toEqual({ year: 2026, month: 9, day: 28 }) // Monday before 1 October
    expect(days).toHaveLength(35)
    expect(days[days.length - 1]).toEqual({ year: 2026, month: 11, day: 1 })
  })

  it('gives a week from the configured week start, and one day for day view', () => {
    expect(visibleDays('week', at('2026-10-16T10:00:00Z'), TZ, 0)[0]).toEqual({ year: 2026, month: 10, day: 11 })
    expect(visibleDays('day', at('2026-10-16T23:30:00Z'), TZ, 1)).toEqual([{ year: 2026, month: 10, day: 17 }])
  })

  it('covers a DST week with the right instants', () => {
    const range = rangeOf(visibleDays('week', at('2026-03-27T12:00:00Z'), TZ, 1), TZ)
    expect((range.end.getTime() - range.start.getTime()) / 3_600_000).toBe(7 * 24 - 1)
  })
})

describe('stepAnchor', () => {
  it('moves by a month across the year end, and by a week', () => {
    expect(stepAnchor('month', at('2026-12-10T12:00:00Z'), TZ, 1).toISOString()).toBe('2027-01-01T11:00:00.000Z')
    expect(stepAnchor('week', at('2026-10-16T10:00:00Z'), TZ, -1).toISOString()).toBe('2026-10-09T10:00:00.000Z')
  })
})

describe('layoutDay', () => {
  it('puts overlapping events side by side and leaves separate ones full width', () => {
    const placed = layoutDay([
      ev('a', '2026-10-16T08:00:00Z', '2026-10-16T09:00:00Z'),
      ev('b', '2026-10-16T08:30:00Z', '2026-10-16T10:00:00Z'),
      ev('c', '2026-10-16T09:00:00Z', '2026-10-16T09:30:00Z'),
      ev('d', '2026-10-16T11:00:00Z', '2026-10-16T12:00:00Z'),
    ])
    const by = Object.fromEntries(placed.map((p) => [p.event.id, [p.column, p.columns]]))
    expect(by).toEqual({ a: [0, 2], b: [1, 2], c: [0, 2], d: [0, 1] })
  })
})

describe('eventsIn', () => {
  it('keeps events that touch the range, in start order', () => {
    const list = eventsIn(
      [
        ev('late', '2026-10-17T10:00:00Z', '2026-10-17T11:00:00Z'),
        ev('early', '2026-10-15T23:00:00Z', '2026-10-16T01:00:00Z'),
        ev('out', '2026-10-20T10:00:00Z', '2026-10-20T11:00:00Z'),
      ],
      at('2026-10-16T00:00:00Z'),
      at('2026-10-18T00:00:00Z')
    )
    expect(list.map((e) => e.id)).toEqual(['early', 'late'])
  })
})

describe('moving and resizing', () => {
  it('keeps the wall-clock time when a move crosses a DST change', () => {
    // Friday 27 March 10:00 Berlin (UTC+1) moved two days to Sunday 29 March: still 10:00, now UTC+2.
    const moved = shiftEvent(ev('a', '2026-03-27T09:00:00Z', '2026-03-27T10:00:00Z'), 0, 2, TZ)
    expect(moved.start.toISOString()).toBe('2026-03-29T08:00:00.000Z')
    expect(moved.end.getTime() - moved.start.getTime()).toBe(3_600_000)
  })

  it('never resizes an event below 15 minutes', () => {
    const e = ev('a', '2026-10-16T09:00:00Z', '2026-10-16T09:30:00Z')
    expect(resizeEvent(e, -60).end.toISOString()).toBe('2026-10-16T09:15:00.000Z')
    expect(resizeEvent(e, 30).end.toISOString()).toBe('2026-10-16T10:00:00.000Z')
  })
})
