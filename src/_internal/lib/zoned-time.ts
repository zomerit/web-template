/**
 * Wall-clock time in a named IANA time zone, on `Intl` alone (date-fns v2 has no time zones).
 * A **zoned date** is a calendar day in that zone; an **instant** is a `Date`. Every conversion
 * goes through the zone's real offset at that moment, so it is right across DST changes.
 */

export type ZonedDate = { year: number; month: number; day: number }
export type ZonedDateTime = ZonedDate & { hour: number; minute: number }

const formatters = new Map<string, Intl.DateTimeFormat>()

function partsFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    })
    formatters.set(timeZone, f)
  }
  return f
}

/** The wall clock in `timeZone` at `instant`. */
export function zonedParts(instant: Date, timeZone: string): ZonedDateTime & { second: number } {
  const out: Record<string, number> = {}
  for (const part of partsFormatter(timeZone).formatToParts(instant)) {
    if (part.type !== 'literal') out[part.type] = Number(part.value)
  }
  return {
    year: out.year,
    month: out.month,
    day: out.day,
    hour: out.hour === 24 ? 0 : out.hour,
    minute: out.minute,
    second: out.second,
  }
}

/** The zone's offset from UTC at `instant`, in minutes (Berlin in summer: 120; Tehran: 210). */
export function zoneOffsetMinutes(instant: Date, timeZone: string): number {
  const p = zonedParts(instant, timeZone)
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
  return Math.round((asUtc - Math.floor(instant.getTime() / 1000) * 1000) / 60_000)
}

/**
 * The instant a wall-clock time in `timeZone` names. A time skipped by a spring-forward change
 * (02:30 in Berlin on the last Sunday of March) resolves to the instant just after the gap; a
 * time repeated by a fall-back change resolves to its first occurrence.
 */
export function zonedToInstant(wall: ZonedDateTime, timeZone: string): Date {
  const guess = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute)
  const first = guess - zoneOffsetMinutes(new Date(guess), timeZone) * 60_000
  const second = guess - zoneOffsetMinutes(new Date(first), timeZone) * 60_000
  if (first === second) return new Date(first)
  // Two candidates: during a repeated hour both are valid (take the earlier); in a gap neither
  // round-trips, so take the later, which lands just after the gap.
  const roundTrips = (t: number) => {
    const p = zonedParts(new Date(t), timeZone)
    return p.hour === wall.hour && p.minute === wall.minute
  }
  const valid = [first, second].filter(roundTrips)
  return new Date(valid.length ? Math.min(...valid) : Math.max(first, second))
}

/** The calendar day `instant` falls on in `timeZone`. */
export function zonedDate(instant: Date, timeZone: string): ZonedDate {
  const { year, month, day } = zonedParts(instant, timeZone)
  return { year, month, day }
}

/** Midnight starting `date` in `timeZone`, as an instant (not always 24 hours before the next). */
export function startOfZonedDay(date: ZonedDate, timeZone: string): Date {
  return zonedToInstant({ ...date, hour: 0, minute: 0 }, timeZone)
}

/** `date` plus `days` calendar days (calendar arithmetic, independent of any zone). */
export function addDays(date: ZonedDate, days: number): ZonedDate {
  const d = new Date(Date.UTC(date.year, date.month - 1, date.day + days))
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() }
}

/** 0 = Sunday … 6 = Saturday, for a calendar day. */
export function weekdayOf(date: ZonedDate): number {
  return new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay()
}

export function sameZonedDate(a: ZonedDate, b: ZonedDate): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day
}

/** A stable key for a calendar day: `2026-03-29`. */
export function zonedDateKey(date: ZonedDate): string {
  return `${date.year}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}`
}

/** Minutes from the zoned day's midnight to `instant` (a 25-hour day runs to 1500). */
export function minutesIntoZonedDay(instant: Date, date: ZonedDate, timeZone: string): number {
  return (instant.getTime() - startOfZonedDay(date, timeZone).getTime()) / 60_000
}
