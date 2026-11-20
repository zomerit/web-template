import { cn, sameZonedDate, startOfZonedDay, addDays, zonedDateKey, type ZonedDate, kitMessages } from '@internal/lib'
import { Text } from '../typography/Text'
import { eventsIn } from './calendar-model'
import { eventStyle, formatDay, timeOf } from './format'
import type { CalendarEvent } from './types'

const MAX_PER_DAY = 3

const s = {
  grid: 'grid grid-cols-7 overflow-hidden rounded-lg border border-border',
  weekday: 'border-b border-border bg-surface-sunken px-2 py-1 text-xs text-muted-foreground',
  cell: (outside: boolean) => cn('min-h-24 border-b border-e border-border p-1', outside && 'bg-surface-sunken'),
  dayNumber: (today: boolean) =>
    cn(
      'mb-1 inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs',
      today && 'bg-primary text-primary-foreground'
    ),
  event:
    'block w-full truncate rounded px-1.5 py-0.5 text-start text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
  more: 'px-1.5 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
}

/** A month grid: up to three events a day, then "+N more", which opens that day. */
export function MonthView({
  days,
  month,
  today,
  events,
  timeZone,
  onEventClick,
  onShowDay,
}: {
  days: ZonedDate[]
  month: number
  today: ZonedDate
  events: CalendarEvent[]
  timeZone: string
  onEventClick?: (event: CalendarEvent) => void
  onShowDay?: (day: ZonedDate) => void
}) {
  return (
    <div className={s.grid} role="grid" data-part="month">
      {days.slice(0, 7).map((d) => (
        <div key={`h${zonedDateKey(d)}`} className={s.weekday} role="columnheader">
          {formatDay(d, { weekday: 'short' })}
        </div>
      ))}
      {days.map((day) => {
        const list = eventsIn(events, startOfZonedDay(day, timeZone), startOfZonedDay(addDays(day, 1), timeZone))
        const hidden = list.length - MAX_PER_DAY
        return (
          <div
            key={zonedDateKey(day)}
            className={s.cell(day.month !== month)}
            role="gridcell"
            aria-label={formatDay(day, { weekday: 'long', month: 'long', day: 'numeric' })}
          >
            <span className={s.dayNumber(sameZonedDate(day, today))}>{day.day}</span>
            {list.slice(0, MAX_PER_DAY).map((event) => (
              <button
                key={event.id}
                type="button"
                className={s.event}
                style={eventStyle(event.color)}
                onClick={() => onEventClick?.(event)}
              >
                {!event.allDay && (
                  <Text
                    as="span"
                    role="caption"
                    className="text-muted-foreground"
                  >{`${timeOf(event.start, timeZone)} `}</Text>
                )}
                {event.title}
              </button>
            ))}
            {hidden > 0 && (
              <button type="button" className={s.more} onClick={() => onShowDay?.(day)}>
                {kitMessages().calendar.more(hidden)}
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
