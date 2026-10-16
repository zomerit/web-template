import {
  addDays,
  startOfZonedDay,
  weekdayOf,
  zonedDate,
  zonedParts,
  zonedToInstant,
  type ZonedDate,
} from '@internal/lib'
import type { CalendarEvent, CalendarView } from './types'

const MIN_EVENT_MINUTES = 15

/** The days a view shows, in the calendar's zone. Month views fill whole weeks. */
export function visibleDays(view: CalendarView, anchor: Date, timeZone: string, weekStartsOn: number): ZonedDate[] {
  const today = zonedDate(anchor, timeZone)
  if (view === 'day') return [today]
  if (view === 'agenda') return Array.from({ length: 14 }, (_, i) => addDays(today, i))
  const weekStart = (d: ZonedDate) => addDays(d, -((weekdayOf(d) - weekStartsOn + 7) % 7))
  if (view === 'week') return Array.from({ length: 7 }, (_, i) => addDays(weekStart(today), i))
  const firstOfMonth = { ...today, day: 1 }
  const daysInMonth = new Date(Date.UTC(today.year, today.month, 0)).getUTCDate()
  const lead = (weekdayOf(firstOfMonth) - weekStartsOn + 7) % 7
  const weeks = Math.ceil((lead + daysInMonth) / 7)
  return Array.from({ length: weeks * 7 }, (_, i) => addDays(firstOfMonth, i - lead))
}

/** The instants a list of days covers: midnight of the first to midnight after the last. */
export function rangeOf(days: ZonedDate[], timeZone: string) {
  return {
    start: startOfZonedDay(days[0], timeZone),
    end: startOfZonedDay(addDays(days[days.length - 1], 1), timeZone),
  }
}

/** The anchor moved one view's worth forward (`1`) or back (`-1`). */
export function stepAnchor(view: CalendarView, anchor: Date, timeZone: string, direction: 1 | -1): Date {
  const p = zonedParts(anchor, timeZone)
  const day = { year: p.year, month: p.month, day: p.day }
  const next =
    view === 'month'
      ? {
          year: p.year + Math.floor((p.month - 1 + direction) / 12),
          month: ((((p.month - 1 + direction) % 12) + 12) % 12) + 1,
          day: 1,
        }
      : addDays(day, direction * (view === 'day' ? 1 : view === 'week' ? 7 : 14))
  return zonedToInstant({ ...next, hour: 12, minute: 0 }, timeZone)
}

/** Events that touch the instant range [start, end). */
export function eventsIn(events: CalendarEvent[], start: Date, end: Date): CalendarEvent[] {
  return events
    .filter((e) => e.start < end && e.end > start)
    .sort((a, b) => a.start.getTime() - b.start.getTime() || b.end.getTime() - a.end.getTime())
}

export type PlacedEvent = { event: CalendarEvent; column: number; columns: number }

/**
 * Side-by-side layout for overlapping timed events in one day: each event takes the first free
 * column, and every event in an overlapping cluster shares that cluster's column count, so none
 * covers another.
 */
export function layoutDay(events: CalendarEvent[]): PlacedEvent[] {
  const sorted = [...events].sort((a, b) => a.start.getTime() - b.start.getTime() || b.end.getTime() - a.end.getTime())
  const placed: PlacedEvent[] = []
  let cluster: PlacedEvent[] = []
  let columnsEnd: number[] = []
  let clusterEnd = -Infinity

  const closeCluster = () => {
    for (const p of cluster) p.columns = columnsEnd.length
    cluster = []
    columnsEnd = []
  }

  for (const event of sorted) {
    const start = event.start.getTime()
    if (start >= clusterEnd) closeCluster()
    let column = columnsEnd.findIndex((end) => end <= start)
    if (column === -1) column = columnsEnd.length
    columnsEnd[column] = event.end.getTime()
    const p = { event, column, columns: 1 }
    cluster.push(p)
    placed.push(p)
    clusterEnd = Math.max(clusterEnd, event.end.getTime())
  }
  closeCluster()
  return placed
}

/** Minutes snapped to the 15-minute grid. */
export const snap15 = (minutes: number) => Math.round(minutes / 15) * 15

export function parseHHMM(text: string): number {
  const [h, m] = text.split(':').map(Number)
  return h * 60 + (m || 0)
}

export type EventChange = { id: string; start: Date; end: Date }

/** The event moved by `minutes` and `days`, keeping its wall-clock time across a DST change. */
export function shiftEvent(event: CalendarEvent, minutes: number, days: number, timeZone: string): EventChange {
  const p = zonedParts(event.start, timeZone)
  const date = addDays({ year: p.year, month: p.month, day: p.day }, days)
  const start = new Date(
    zonedToInstant({ ...date, hour: p.hour, minute: p.minute }, timeZone).getTime() + minutes * 60_000
  )
  return { id: event.id, start, end: new Date(start.getTime() + (event.end.getTime() - event.start.getTime())) }
}

/** The event's end moved by `minutes`, never shorter than 15 minutes. */
export function resizeEvent(event: CalendarEvent, minutes: number): EventChange {
  const end = Math.max(event.end.getTime() + minutes * 60_000, event.start.getTime() + MIN_EVENT_MINUTES * 60_000)
  return { id: event.id, start: event.start, end: new Date(end) }
}
