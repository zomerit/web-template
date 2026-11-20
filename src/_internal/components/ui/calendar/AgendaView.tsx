import { zonedDate, zonedDateKey, type ZonedDate, kitMessages } from '@internal/lib'
import { Flex } from '../layout/Flex'
import { Heading } from '../typography/Heading'
import { Text } from '../typography/Text'
import { eventStyle, formatDay, timeOf } from './format'
import type { CalendarEvent } from './types'

const s = {
  item: 'w-full rounded-md px-3 py-2 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11',
}

/** Events listed by day — the calendar's form on a phone, and its own `agenda` view. */
export function AgendaView({
  days,
  events,
  timeZone,
  onEventClick,
}: {
  days: ZonedDate[]
  events: CalendarEvent[]
  timeZone: string
  onEventClick?: (event: CalendarEvent) => void
}) {
  const keys = new Set(days.map(zonedDateKey))
  const byDay = new Map<string, CalendarEvent[]>()
  for (const event of events) {
    const key = zonedDateKey(zonedDate(event.start, timeZone))
    if (!keys.has(key)) continue
    byDay.set(key, [...(byDay.get(key) ?? []), event])
  }
  const withEvents = days.filter((d) => byDay.has(zonedDateKey(d)))

  if (withEvents.length === 0) {
    return (
      <Text role="body" className="text-muted-foreground" data-part="agenda-empty">
        {kitMessages().calendar.nothingScheduled}
      </Text>
    )
  }

  return (
    <Flex direction="column" gap="4" data-part="agenda">
      {withEvents.map((day) => (
        <Flex key={zonedDateKey(day)} direction="column" gap="1">
          <Heading role="label" as="h3">
            {formatDay(day, { weekday: 'long', month: 'long', day: 'numeric' })}
          </Heading>
          {byDay.get(zonedDateKey(day))!.map((event) => (
            <button
              key={event.id}
              type="button"
              className={s.item}
              style={eventStyle(event.color)}
              onClick={() => onEventClick?.(event)}
            >
              <Text role="label">{event.title}</Text>
              <Text role="caption" className="text-muted-foreground">
                {event.allDay
                  ? kitMessages().calendar.allDay
                  : `${timeOf(event.start, timeZone)} – ${timeOf(event.end, timeZone)}`}
              </Text>
            </button>
          ))}
        </Flex>
      ))}
    </Flex>
  )
}
