import {
  DndContext,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  addDays,
  cn,
  minutesIntoZonedDay,
  sameZonedDate,
  startOfZonedDay,
  weekdayOf,
  zonedDate,
  zonedDateKey,
  type ZonedDate,
  kitMessages,
} from '@internal/lib'
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { Text } from '../typography/Text'
import { eventsIn, layoutDay, parseHHMM, resizeEvent, shiftEvent, snap15, type EventChange } from './calendar-model'
import { eventStyle, formatDay, formatInZone, timeOf } from './format'
import type { CalendarEvent, WorkingHours } from './types'

const HOUR_PX = 48
const DAY_PX = HOUR_PX * 24

const s = {
  scroller: 'max-h-[40rem] overflow-y-auto rounded-lg border border-border',
  sticky: 'sticky top-0 z-float bg-surface',
  header: 'grid border-b border-border',
  dayHead: (today: boolean) =>
    cn('px-2 py-1.5 text-center text-xs', today ? 'font-semibold text-primary' : 'text-muted-foreground'),
  allDay: 'grid border-b border-border',
  body: 'relative grid',
  gutter: 'relative border-e border-border text-[11px] text-muted-foreground',
  column: 'relative border-e border-border',
  hourLine: 'pointer-events-none absolute inset-x-0 border-t border-border-subtle',
  offHours: 'pointer-events-none absolute inset-x-0 bg-surface-sunken',
  now: 'pointer-events-none absolute inset-x-0 z-raised border-t-2 border-destructive',
  event:
    'absolute z-raised overflow-hidden rounded-md px-1.5 py-1 text-start text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring',
  resize: 'absolute inset-x-0 bottom-0 h-2 cursor-ns-resize touch-none',
  allDayEvent:
    'm-0.5 block truncate rounded px-1.5 py-0.5 text-start text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
}

function TimedEvent({
  event,
  top,
  height,
  left,
  width,
  timeZone,
  editable,
  resizeDelta,
  onClick,
  onKeyDown,
}: {
  event: CalendarEvent
  top: number
  height: number
  left: string
  width: string
  timeZone: string
  editable: boolean
  resizeDelta: number
  onClick?: () => void
  onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => void
}) {
  const {
    setNodeRef,
    transform: t,
    isDragging,
    listeners,
    attributes,
  } = useDraggable({ id: event.id, disabled: !editable })
  const { setNodeRef: setResizeRef, listeners: resizeListeners } = useDraggable({
    id: `resize:${event.id}`,
    disabled: !editable,
  })
  return (
    <button
      ref={setNodeRef}
      type="button"
      className={cn(s.event, editable && 'cursor-grab touch-none', isDragging && 'opacity-70 shadow-overlay')}
      style={{
        ...eventStyle(event.color),
        top,
        height: Math.max(height + resizeDelta, HOUR_PX / 4),
        // The lane mirrors with the language (RFC 0151 §4.1); the drag delta below is the pointer's own.
        insetInlineStart: left,
        width,
        transform: t ? `translate(${t.x}px, ${t.y}px)` : undefined,
      }}
      aria-label={`${kitMessages().calendar.eventLabel(event.title, `${formatInZone(event.start, timeZone, { weekday: 'long' })} ${timeOf(event.start, timeZone)}`, timeOf(event.end, timeZone))}${editable ? `. ${kitMessages().calendar.eventKeys}` : ''}`}
      onClick={onClick}
      onKeyDown={onKeyDown}
      {...listeners}
      {...attributes}
      role="button"
    >
      <span className="block truncate font-medium">{event.title}</span>
      {height >= HOUR_PX / 2 && (
        <span className="block truncate text-muted-foreground">{`${timeOf(event.start, timeZone)} – ${timeOf(event.end, timeZone)}`}</span>
      )}
      {editable && (
        <span
          ref={setResizeRef}
          className={s.resize}
          aria-hidden
          // The handle sits inside the movable block: its press must start a resize, not a move.
          onPointerDown={(e) => {
            e.stopPropagation()
            resizeListeners?.onPointerDown?.(e)
          }}
        />
      )}
    </button>
  )
}

function DayColumn({
  day,
  timeZone,
  events,
  workingHours,
  isToday,
  now,
  editable,
  resizing,
  onEventClick,
  onEventKey,
  onSlotSelect,
}: {
  day: ZonedDate
  timeZone: string
  events: CalendarEvent[]
  workingHours?: WorkingHours
  isToday: boolean
  now: Date
  editable: boolean
  resizing: { id: string; y: number } | null
  onEventClick?: (event: CalendarEvent) => void
  onEventKey: (event: CalendarEvent, e: KeyboardEvent<HTMLButtonElement>) => void
  onSlotSelect?: (slot: { start: Date; end: Date }) => void
}) {
  const { setNodeRef } = useDroppable({ id: `day:${zonedDateKey(day)}` })
  const dayStart = startOfZonedDay(day, timeZone)
  const dayEnd = startOfZonedDay(addDays(day, 1), timeZone)
  const px = (instant: Date) =>
    (Math.min(Math.max(minutesIntoZonedDay(instant, day, timeZone), 0), 24 * 60) / 60) * HOUR_PX

  const workDays = workingHours?.days ?? [1, 2, 3, 4, 5]
  const works = workingHours && workDays.includes(weekdayOf(day))
  const workStart = workingHours ? (parseHHMM(workingHours.start) / 60) * HOUR_PX : 0
  const workEnd = workingHours ? (parseHHMM(workingHours.end) / 60) * HOUR_PX : DAY_PX

  const selectSlot = (e: MouseEvent<HTMLDivElement>) => {
    if (!onSlotSelect || e.target !== e.currentTarget) return
    const y = e.clientY - e.currentTarget.getBoundingClientRect().top
    const minutes = snap15((y / HOUR_PX) * 60)
    const start = new Date(dayStart.getTime() + minutes * 60_000)
    onSlotSelect({ start, end: new Date(start.getTime() + 60 * 60_000) })
  }

  const timed = events.filter((e) => !e.allDay)
  return (
    <div ref={setNodeRef} className={s.column} style={{ height: DAY_PX }} onClick={selectSlot} data-part="day-column">
      {workingHours &&
        (works ? (
          <>
            <div className={s.offHours} style={{ top: 0, height: workStart }} />
            <div className={s.offHours} style={{ top: workEnd, height: DAY_PX - workEnd }} />
          </>
        ) : (
          <div className={s.offHours} style={{ top: 0, height: DAY_PX }} />
        ))}
      {Array.from({ length: 24 }, (_, h) => (
        <div key={h} className={s.hourLine} style={{ top: h * HOUR_PX }} />
      ))}
      {isToday && now >= dayStart && now < dayEnd && <div className={s.now} style={{ top: px(now) }} aria-hidden />}
      {layoutDay(timed).map(({ event, column, columns }) => (
        <TimedEvent
          key={event.id}
          event={event}
          top={px(event.start < dayStart ? dayStart : event.start)}
          height={px(event.end > dayEnd ? dayEnd : event.end) - px(event.start < dayStart ? dayStart : event.start)}
          left={`calc(${(column / columns) * 100}% + 2px)`}
          width={`calc(${100 / columns}% - 4px)`}
          timeZone={timeZone}
          editable={editable}
          resizeDelta={resizing?.id === event.id ? resizing.y : 0}
          onClick={() => onEventClick?.(event)}
          onKeyDown={(e) => onEventKey(event, e)}
        />
      ))}
    </div>
  )
}

/**
 * The week and day views: a 24-hour grid per day, events side by side when they overlap, working
 * hours shaded, a line at the current time. With `onEventChange`, events move by dragging (to
 * another time or day) and resize from their bottom edge, snapping to 15 minutes — or from the
 * keyboard: Alt + arrows move, Alt + Shift + up/down change the length.
 */
export function TimeGridView({
  days,
  today,
  events,
  timeZone,
  workingHours,
  onEventClick,
  onEventChange,
  onSlotSelect,
}: {
  days: ZonedDate[]
  today: ZonedDate
  events: CalendarEvent[]
  timeZone: string
  workingHours?: WorkingHours
  onEventClick?: (event: CalendarEvent) => void
  onEventChange?: (change: EventChange) => void
  onSlotSelect?: (slot: { start: Date; end: Date }) => void
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const [now, setNow] = useState(() => new Date())
  const [resizing, setResizing] = useState<{ id: string; y: number } | null>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }))
  const editable = !!onEventChange
  const byId = new Map(events.map((e) => [e.id, e]))
  const columns = `3.5rem repeat(${days.length}, minmax(0, 1fr))`

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(id)
  }, [])

  // Open on the working day (or 08:00), not midnight.
  useEffect(() => {
    const startMinutes = workingHours ? parseHHMM(workingHours.start) : 8 * 60
    scroller.current?.scrollTo({ top: (startMinutes / 60) * HOUR_PX - HOUR_PX / 2 })
  }, [workingHours])

  const onDragEnd = ({ active, delta, over }: DragEndEvent) => {
    setResizing(null)
    const id = String(active.id)
    const minutes = snap15((delta.y / HOUR_PX) * 60)
    if (id.startsWith('resize:')) {
      const event = byId.get(id.slice('resize:'.length))
      if (event && minutes !== 0) onEventChange?.(resizeEvent(event, minutes))
      return
    }
    const event = byId.get(id)
    if (!event) return
    const fromKey = zonedDateKey(zonedDate(event.start, timeZone))
    const toKey = over ? String(over.id).slice('day:'.length) : fromKey
    const dayDelta =
      days.findIndex((d) => zonedDateKey(d) === toKey) - days.findIndex((d) => zonedDateKey(d) === fromKey)
    if (minutes !== 0 || dayDelta !== 0)
      onEventChange?.(shiftEvent(event, minutes, Number.isFinite(dayDelta) ? dayDelta : 0, timeZone))
  }

  const onEventKey = (event: CalendarEvent, e: KeyboardEvent<HTMLButtonElement>) => {
    if (!onEventChange || !e.altKey) return
    const step = { ArrowUp: -15, ArrowDown: 15 }[e.key as 'ArrowUp' | 'ArrowDown']
    if (e.shiftKey && step) onEventChange(resizeEvent(event, step))
    else if (step) onEventChange(shiftEvent(event, step, 0, timeZone))
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
      onEventChange(shiftEvent(event, 0, e.key === 'ArrowLeft' ? -1 : 1, timeZone))
    else return
    e.preventDefault()
  }

  const allDay = days.map((day) =>
    eventsIn(events, startOfZonedDay(day, timeZone), startOfZonedDay(addDays(day, 1), timeZone)).filter((e) => e.allDay)
  )
  const timedByDay = days.map((day) =>
    eventsIn(events, startOfZonedDay(day, timeZone), startOfZonedDay(addDays(day, 1), timeZone)).filter(
      (e) => !e.allDay
    )
  )

  return (
    <DndContext
      sensors={sensors}
      // The grid scrolls itself; dnd-kit's auto-scroll would add its own scroll to the drag delta.
      autoScroll={false}
      onDragMove={({ active, delta }) =>
        String(active.id).startsWith('resize:') &&
        setResizing({ id: String(active.id).slice('resize:'.length), y: delta.y })
      }
      onDragEnd={onDragEnd}
      onDragCancel={() => setResizing(null)}
    >
      <div ref={scroller} className={s.scroller} data-part="time-grid">
        {/* Day names and the all-day row stay in view while the hours scroll. */}
        <div className={s.sticky}>
          <div className={s.header} style={{ gridTemplateColumns: columns }}>
            <div />
            {days.map((day) => (
              <div key={zonedDateKey(day)} className={s.dayHead(sameZonedDate(day, today))}>
                {formatDay(day, { weekday: 'short', day: 'numeric' })}
              </div>
            ))}
          </div>
          {allDay.some((list) => list.length > 0) && (
            <div className={s.allDay} style={{ gridTemplateColumns: columns }}>
              <Text role="caption" className="px-1 py-1 text-muted-foreground">
                {kitMessages().calendar.allDay}
              </Text>
              {allDay.map((list, i) => (
                <div key={i}>
                  {list.map((event) => (
                    <button
                      key={event.id}
                      type="button"
                      className={s.allDayEvent}
                      style={eventStyle(event.color)}
                      onClick={() => onEventClick?.(event)}
                    >
                      {event.title}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
        <div className={s.body} style={{ gridTemplateColumns: columns }}>
          <div className={s.gutter} style={{ height: DAY_PX }} aria-hidden>
            {Array.from({ length: 23 }, (_, h) => (
              <span key={h} className="absolute end-1 -translate-y-1/2" style={{ top: (h + 1) * HOUR_PX }}>
                {new Intl.DateTimeFormat(undefined, { hour: 'numeric', timeZone: 'UTC' }).format(
                  new Date(Date.UTC(2000, 0, 1, h + 1))
                )}
              </span>
            ))}
          </div>
          {days.map((day, i) => (
            <DayColumn
              key={zonedDateKey(day)}
              day={day}
              timeZone={timeZone}
              events={timedByDay[i]}
              workingHours={workingHours}
              isToday={sameZonedDate(day, today)}
              now={now}
              editable={editable}
              resizing={resizing}
              onEventClick={onEventClick}
              onEventKey={onEventKey}
              onSlotSelect={onSlotSelect}
            />
          ))}
        </div>
      </div>
    </DndContext>
  )
}
