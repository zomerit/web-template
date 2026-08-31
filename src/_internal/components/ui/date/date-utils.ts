import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format as formatDate,
  isAfter,
  isBefore,
  isSameDay,
  isSameMonth,
  parse as parseDate,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns'
import { defaultWeekStart } from './week-start'
import type { WeekStart } from './types'

export { isSameDay, isSameMonth, isAfter, isBefore, addMonths, subMonths }

export function buildMonthGrid(month: Date, weekStartsOn: WeekStart = defaultWeekStart()): Date[] {
  const first = startOfWeek(startOfMonth(month), { weekStartsOn })
  const last = endOfWeek(endOfMonth(month), { weekStartsOn })
  return eachDayOfInterval({ start: first, end: last })
}

export function weekBounds(date: Date, weekStartsOn: WeekStart = defaultWeekStart()): WeekValueLike {
  return {
    start: startOfWeek(date, { weekStartsOn }),
    end: endOfWeek(date, { weekStartsOn }),
  }
}

type WeekValueLike = { start: Date; end: Date }

export function isInWeek(date: Date, week: WeekValueLike): boolean {
  return !isBefore(date, week.start) && !isAfter(date, week.end)
}

export function isInRange(date: Date, from: Date, to: Date): boolean {
  return !isBefore(date, from) && !isAfter(date, to)
}

export function weekDayLabels(weekStartsOn: WeekStart = defaultWeekStart()): string[] {
  const base = startOfWeek(new Date(2024, 0, 1), { weekStartsOn })
  return Array.from({ length: 7 }, (_, i) => formatDate(addDays(base, i), 'EEEEEE'))
}

export function format(date: Date, pattern: string): string {
  return formatDate(date, pattern)
}

export function tryParse(text: string, pattern: string, reference: Date): Date | null {
  const parsed = parseDate(text, pattern, reference)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed
}

export function withTimeOf(date: Date, time: Date): Date {
  const next = new Date(date)
  next.setHours(time.getHours(), time.getMinutes(), 0, 0)
  return next
}

export function defaultFormat(withTime: boolean): string {
  return withTime ? 'yyyy-MM-dd HH:mm' : 'yyyy-MM-dd'
}

export function weekRangeLabel(week: WeekValueLike): string {
  const sameMonth = isSameMonth(week.start, week.end)
  const startLabel = formatDate(week.start, sameMonth ? 'MMM d' : 'MMM d')
  const endLabel = formatDate(week.end, 'd')
  return sameMonth ? `${startLabel} – ${endLabel}` : `${startLabel} – ${formatDate(week.end, 'MMM d')}`
}
