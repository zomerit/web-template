import { describe, expect, it } from 'vitest'
import {
  addDays,
  minutesIntoZonedDay,
  startOfZonedDay,
  weekdayOf,
  zonedDate,
  zonedParts,
  zonedToInstant,
  zoneOffsetMinutes,
} from './zoned-time'

const BERLIN = 'Europe/Berlin'
const NEW_YORK = 'America/New_York'
const TEHRAN = 'Asia/Tehran'

describe('zoned time', () => {
  it('reads offsets on both sides of a DST change', () => {
    expect(zoneOffsetMinutes(new Date('2026-03-28T12:00:00Z'), BERLIN)).toBe(60)
    expect(zoneOffsetMinutes(new Date('2026-03-30T12:00:00Z'), BERLIN)).toBe(120)
    expect(zoneOffsetMinutes(new Date('2026-11-02T12:00:00Z'), NEW_YORK)).toBe(-300)
    expect(zoneOffsetMinutes(new Date('2026-07-01T12:00:00Z'), TEHRAN)).toBe(210)
  })

  it('round-trips a wall-clock time in a half-hour zone', () => {
    const instant = zonedToInstant({ year: 2026, month: 10, day: 16, hour: 9, minute: 30 }, TEHRAN)
    expect(instant.toISOString()).toBe('2026-10-16T06:00:00.000Z')
    expect(zonedParts(instant, TEHRAN)).toMatchObject({ hour: 9, minute: 30, day: 16 })
  })

  it('moves a time skipped by spring-forward to just after the gap', () => {
    // Berlin skips 02:00–03:00 on 29 March 2026.
    const instant = zonedToInstant({ year: 2026, month: 3, day: 29, hour: 2, minute: 30 }, BERLIN)
    expect(zonedParts(instant, BERLIN)).toMatchObject({ hour: 3, minute: 30 })
  })

  it('takes the first of a repeated hour at fall-back', () => {
    // New York repeats 01:00–02:00 on 1 November 2026; the first is still EDT (-4).
    const instant = zonedToInstant({ year: 2026, month: 11, day: 1, hour: 1, minute: 30 }, NEW_YORK)
    expect(instant.toISOString()).toBe('2026-11-01T05:30:00.000Z')
  })

  it('knows a DST day is 23 or 25 hours long', () => {
    const spring = { year: 2026, month: 3, day: 29 }
    const len = (d: typeof spring, tz: string) =>
      (startOfZonedDay(addDays(d, 1), tz).getTime() - startOfZonedDay(d, tz).getTime()) / 3_600_000
    expect(len(spring, BERLIN)).toBe(23)
    expect(len({ year: 2026, month: 11, day: 1 }, NEW_YORK)).toBe(25)
  })

  it('places an instant on its zoned day, with minutes from that midnight', () => {
    const instant = new Date('2026-10-16T22:30:00Z') // 00:30 on the 17th in Berlin
    const day = zonedDate(instant, BERLIN)
    expect(day).toEqual({ year: 2026, month: 10, day: 17 })
    expect(minutesIntoZonedDay(instant, day, BERLIN)).toBe(30)
  })

  it('does calendar arithmetic across months and knows weekdays', () => {
    expect(addDays({ year: 2026, month: 12, day: 30 }, 3)).toEqual({ year: 2027, month: 1, day: 2 })
    expect(weekdayOf({ year: 2026, month: 10, day: 16 })).toBe(5) // a Friday
  })
})
