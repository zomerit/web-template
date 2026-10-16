import type { ZonedDate } from '@internal/lib'

/** Formats a calendar day without shifting it through any zone (noon UTC, read in UTC). */
export function formatDay(date: ZonedDate, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' }).format(
    new Date(Date.UTC(date.year, date.month - 1, date.day, 12))
  )
}

/** Formats an instant as the calendar's zone shows it. */
export function formatInZone(instant: Date, timeZone: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(undefined, { ...options, timeZone }).format(instant)
}

export const timeOf = (instant: Date, timeZone: string) =>
  formatInZone(instant, timeZone, { hour: 'numeric', minute: '2-digit' })

/** The background and edge an event gets from its colour slot. Text stays in a text token. */
export function eventStyle(color?: number) {
  const slot = `var(--color-chart-${color ?? 1})`
  return {
    background: `color-mix(in oklch, ${slot} 16%, var(--color-surface))`,
    borderInlineStart: `3px solid ${slot}`,
  }
}
