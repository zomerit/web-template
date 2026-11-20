import { useCompact } from '../panel-set/use-compact'
import { zonedDate, zonedToInstant, type ZonedDate, kitMessages } from '@internal/lib'
import { useEffect, useRef } from 'react'
import { Button } from '../Button'
import { IconButton } from '../IconButton'
import { ChevronLeft, ChevronRight } from '../icons'
import { Flex } from '../layout/Flex'
import { SegmentedControl } from '../segmented-control/SegmentedControl'
import { Heading } from '../typography/Heading'
import { defaultWeekStart } from '../date/week-start'
import { AgendaView } from './AgendaView'
import { rangeOf, stepAnchor, visibleDays } from './calendar-model'
import { formatDay } from './format'
import { MonthView } from './MonthView'
import type { EventChange } from './calendar-model'
import { TimeGridView } from './TimeGridView'
import type { CalendarEvent, CalendarRange, CalendarView, WorkingHours } from './types'

export interface CalendarProps {
  /** What the calendar shows — its region's name ("Bookings for Ana"). */
  label: string
  view: CalendarView
  /** Any instant inside the period to show. */
  date: Date
  /** IANA zone the calendar is drawn in (the business's, not the browser's). Required on purpose. */
  timeZone: string
  events: CalendarEvent[]
  /** Day 0 = Sunday. Defaults to the locale's week start, as DatePicker does. */
  weekStartsOn?: number
  workingHours?: WorkingHours
  /** With these, the calendar draws its own toolbar: back, Today, forward, and the view switch. */
  onDateChange?: (date: Date) => void
  onViewChange?: (view: CalendarView) => void
  /** The instants on screen changed — load the events for them. */
  onRangeChange?: (range: CalendarRange) => void
  onEventClick?: (event: CalendarEvent) => void
  /** Week and day views: an event was moved or resized (snapped to 15 minutes). */
  onEventChange?: (change: EventChange) => void
  /** Week and day views: an empty slot was clicked (an hour from the 15-minute mark under it). */
  onSlotSelect?: (slot: CalendarRange) => void
  className?: string
}

const VIEWS: { value: CalendarView; label: string }[] = [
  { value: 'month', label: 'Month' },
  { value: 'week', label: 'Week' },
  { value: 'day', label: 'Day' },
  { value: 'agenda', label: 'Agenda' },
]

const COMPACT_BELOW = 768

function titleFor(view: CalendarView, days: ZonedDate[], anchor: ZonedDate): string {
  if (view === 'month') return formatDay(anchor, { month: 'long', year: 'numeric' })
  if (view === 'day') return formatDay(anchor, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
  const first = days[0]
  const last = days[days.length - 1]
  return `${formatDay(first, { month: 'short', day: 'numeric' })} – ${formatDay(last, { month: 'short', day: 'numeric', year: 'numeric' })}`
}

/**
 * Events on a month, week or day grid, or as an agenda (RFC 0132 §7): bookings, leave, due dates.
 * Drawn in an explicit time zone, so a business in Berlin sees its own day from anywhere, and
 * correct across DST changes. Below 768px it is always the agenda.
 */
export function Calendar({
  label,
  view,
  date,
  timeZone,
  events,
  weekStartsOn,
  workingHours,
  onDateChange,
  onViewChange,
  onRangeChange,
  onEventClick,
  onEventChange,
  onSlotSelect,
  className,
}: CalendarProps) {
  const ref = useRef<HTMLDivElement>(null)
  const compact = useCompact(ref, COMPACT_BELOW, false)
  const weekStart = weekStartsOn ?? defaultWeekStart()
  const shown: CalendarView = compact ? 'agenda' : view
  // On a phone the agenda covers the period the chosen view would.
  const periodView = view === 'agenda' ? 'agenda' : view
  const days = visibleDays(compact ? periodView : shown, date, timeZone, weekStart)
  const range = rangeOf(days, timeZone)
  const anchor = zonedDate(date, timeZone)
  const today = zonedDate(new Date(), timeZone)

  useEffect(() => {
    onRangeChange?.(range)
    // Only when the instants change, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range.start.getTime(), range.end.getTime()])

  const showDay = (day: ZonedDate) => {
    onDateChange?.(zonedToInstant({ ...day, hour: 12, minute: 0 }, timeZone))
    onViewChange?.('day')
  }

  return (
    <div ref={ref} className={className} role="region" aria-label={label} data-component="Calendar">
      <Flex direction="column" gap="3">
        {(onDateChange || onViewChange) && (
          <Flex align="center" justify="between" gap="2" wrap="wrap" data-part="toolbar">
            <Flex align="center" gap="1">
              {onDateChange && (
                <>
                  <IconButton
                    icon={ChevronLeft}
                    aria-label={kitMessages().calendar.previous}
                    onClick={() => onDateChange(stepAnchor(view, date, timeZone, -1))}
                  />
                  <Button variant="outline" size="sm" onClick={() => onDateChange(new Date())}>
                    {kitMessages().common.today}
                  </Button>
                  <IconButton
                    icon={ChevronRight}
                    aria-label={kitMessages().calendar.next}
                    onClick={() => onDateChange(stepAnchor(view, date, timeZone, 1))}
                  />
                </>
              )}
              <Heading role="label" as="h2" className="ms-2">
                {titleFor(view, days, anchor)}
              </Heading>
            </Flex>
            {onViewChange && !compact && (
              <SegmentedControl items={VIEWS} value={view} onValueChange={(v) => onViewChange(v as CalendarView)} />
            )}
          </Flex>
        )}

        {shown === 'month' && (
          <MonthView
            days={days}
            month={anchor.month}
            today={today}
            events={events}
            timeZone={timeZone}
            onEventClick={onEventClick}
            onShowDay={onDateChange ? showDay : undefined}
          />
        )}
        {(shown === 'week' || shown === 'day') && (
          <TimeGridView
            days={days}
            today={today}
            events={events}
            timeZone={timeZone}
            workingHours={workingHours}
            onEventClick={onEventClick}
            onEventChange={onEventChange}
            onSlotSelect={onSlotSelect}
          />
        )}
        {shown === 'agenda' && (
          <AgendaView days={days} events={events} timeZone={timeZone} onEventClick={onEventClick} />
        )}
      </Flex>
    </div>
  )
}

export type { EventChange }
