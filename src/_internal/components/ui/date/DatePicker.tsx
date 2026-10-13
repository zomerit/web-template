import { useState } from 'react'
import { cn } from '@internal/lib'
import { CalendarHeader } from './CalendarHeader'
import { MonthYearPanel } from './MonthYearPanel'
import { DayGrid } from './DayGrid'
import {
  addMonths,
  isAfter,
  isBefore,
  isInRange,
  isInWeek,
  isSameDay,
  isSameMonth,
  subMonths,
  weekBounds,
} from './date-utils'
import { defaultWeekStart } from './week-start'
import type {
  DatePickerProps,
  DateRange,
  DayState,
  MultipleDatePickerProps,
  RangeDatePickerProps,
  SingleDatePickerProps,
  WeekDatePickerProps,
  WeekValue,
} from './types'

const s = {
  // Fills its container (a sheet, a page, a phone-width popover); touch days shrink to fit a
  // narrow one. The floors hold where the container sizes to its content (a popover, a centred
  // column): 320px fits seven 44px touch days — capped by the viewport (not `%`, which is cyclic
  // there) so a phone never scrolls sideways — and 260px the dense mouse ones.
  root: 'flex flex-col w-full pointer-coarse:min-w-[min(320px,calc(100vw-5.5rem))] pointer-fine:min-w-[260px]',
}

function seedMonth(props: DatePickerProps): Date {
  if (props.defaultMonth) return props.defaultMonth
  const mode = props.mode ?? 'single'
  if (mode === 'single') {
    const p = props as SingleDatePickerProps
    return p.defaultValue ?? p.value ?? new Date()
  }
  if (mode === 'multiple') {
    const p = props as MultipleDatePickerProps
    return p.defaultValue?.[0] ?? p.value?.[0] ?? new Date()
  }
  if (mode === 'week') {
    const p = props as WeekDatePickerProps
    return p.defaultValue?.start ?? p.value?.start ?? new Date()
  }
  const p = props as RangeDatePickerProps
  return p.defaultValue?.from ?? p.value?.from ?? new Date()
}

/** The range after clicking `day`: a click starts a new range unless it ends the open one. */
function nextRange(range: DateRange | null, day: Date): DateRange {
  if (!range || range.to !== null || isBefore(day, range.from)) return { from: day, to: null }
  return { from: range.from, to: day }
}

/** A day's place in the range — while only `from` is picked, the hovered day previews the end. */
function rangeDayState(day: Date, range: DateRange | null, hoverDate: Date | null) {
  if (!range) return { inRange: false, selected: false }
  const end = range.to ?? hoverDate
  let inRange = false
  if (end) inRange = isBefore(end, range.from) ? isInRange(day, end, range.from) : isInRange(day, range.from, end)
  const selected = isSameDay(day, range.from) || (!!range.to && isSameDay(day, range.to))
  return { inRange, selected }
}

export function DatePicker(props: DatePickerProps) {
  const mode = props.mode ?? 'single'
  const weekStartsOn = props.weekStartsOn ?? defaultWeekStart()
  const size = props.size ?? 'md'
  const today = new Date()
  const fromYear = props.fromYear ?? today.getFullYear() - 10
  const toYear = props.toYear ?? today.getFullYear() + 10

  const [monthState, setMonthState] = useState(seedMonth(props))
  const month = props.month ?? monthState
  const [panelOpen, setPanelOpen] = useState(false)
  const [panelYear, setPanelYear] = useState(month.getFullYear())
  const [hoverDate, setHoverDate] = useState<Date | null>(null)

  const singleP = props as SingleDatePickerProps
  const [singleState, setSingleState] = useState<Date | null>(singleP.defaultValue ?? null)
  const singleValue = singleP.value !== undefined ? singleP.value : singleState

  const multiP = props as MultipleDatePickerProps
  const [multiState, setMultiState] = useState<Date[]>(multiP.defaultValue ?? [])
  const multiValue = multiP.value !== undefined ? multiP.value : multiState

  const weekP = props as WeekDatePickerProps
  const [weekState, setWeekState] = useState<WeekValue | null>(weekP.defaultValue ?? null)
  const weekValue = weekP.value !== undefined ? weekP.value : weekState

  const rangeP = props as RangeDatePickerProps
  const [rangeState, setRangeState] = useState<DateRange | null>(rangeP.defaultValue ?? null)
  const rangeValue = rangeP.value !== undefined ? rangeP.value : rangeState

  function changeMonth(next: Date) {
    if (props.month === undefined) setMonthState(next)
    props.onMonthChange?.(next)
  }

  function isDisabled(day: Date): boolean {
    if (props.min && isBefore(day, props.min)) return true
    if (props.max && isAfter(day, props.max)) return true
    return props.disabled?.(day) ?? false
  }

  function openPanel() {
    setPanelYear(month.getFullYear())
    setPanelOpen(true)
  }

  function goToToday() {
    changeMonth(new Date(today.getFullYear(), today.getMonth(), 1))
    setPanelOpen(false)
  }

  function pickMonthYear(pickedMonth: number) {
    changeMonth(new Date(panelYear, pickedMonth, 1))
    setPanelOpen(false)
  }

  function handleDayClick(day: Date) {
    if (isDisabled(day)) return
    if (mode === 'single') {
      if (singleP.value === undefined) setSingleState(day)
      singleP.onValueChange?.(day)
      return
    }
    if (mode === 'multiple') {
      const exists = multiValue.some((d) => isSameDay(d, day))
      const next = exists ? multiValue.filter((d) => !isSameDay(d, day)) : [...multiValue, day]
      if (multiP.value === undefined) setMultiState(next)
      multiP.onValueChange?.(next)
      return
    }
    if (mode === 'week') {
      const next = weekBounds(day, weekStartsOn)
      if (weekP.value === undefined) setWeekState(next)
      weekP.onValueChange?.(next)
      return
    }
    // range
    const next = nextRange(rangeValue, day)
    if (rangeP.value === undefined) setRangeState(next)
    rangeP.onValueChange?.(next)
  }

  function getDayState(day: Date): DayState {
    const base: DayState = {
      selected: false,
      inRange: false,
      today: isSameDay(day, today),
      outsideMonth: false,
      disabled: isDisabled(day),
    }
    if (mode === 'single') {
      return { ...base, selected: !!singleValue && isSameDay(day, singleValue) }
    }
    if (mode === 'multiple') {
      return { ...base, selected: multiValue.some((d) => isSameDay(d, day)) }
    }
    if (mode === 'week') {
      const previewWeek = !weekValue && hoverDate ? weekBounds(hoverDate, weekStartsOn) : null
      const activeWeek = weekValue ?? previewWeek
      return { ...base, inRange: !!activeWeek && isInWeek(day, activeWeek) }
    }
    // range
    return { ...base, ...rangeDayState(day, rangeValue, hoverDate) }
  }

  return (
    <div className={cn(s.root, props.className)}>
      <CalendarHeader
        month={month}
        onPrev={() => changeMonth(subMonths(month, 1))}
        onNext={() => changeMonth(addMonths(month, 1))}
        onLabelClick={() => (panelOpen ? setPanelOpen(false) : openPanel())}
        onToday={isSameMonth(month, today) ? undefined : goToToday}
      />
      {panelOpen ? (
        <MonthYearPanel
          year={panelYear}
          month={month.getMonth()}
          fromYear={fromYear}
          toYear={toYear}
          onYearChange={setPanelYear}
          onMonthPick={pickMonthYear}
        />
      ) : (
        <DayGrid
          month={month}
          weekStartsOn={weekStartsOn}
          size={size}
          getDayState={getDayState}
          dayClassName={props.dayClassName}
          onDayClick={handleDayClick}
          onDayHover={(d) => setHoverDate(d)}
        />
      )}
    </div>
  )
}
