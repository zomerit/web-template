import { cn } from '@internal/lib'
import { buildMonthGrid, isSameMonth, weekDayLabels } from './date-utils'
import { defaultWeekStart } from './week-start'
import type { DatePickerSize, DayState, WeekStart } from './types'
import { Button } from '../Button'

export type { DayState }

// Touch first: 44px days under a finger (WCAG 2.5.5 — seven fit DatePicker's 320px), narrowing
// only when the picker's container is narrower than that; the dense sizes under a mouse. Keyed to
// the pointer, not the width: a tablet is still a finger.
const SIZE: Record<DatePickerSize, string> = {
  sm: 'h-11 w-full max-w-11 text-sm pointer-fine:h-7 pointer-fine:w-7 pointer-fine:text-xs',
  md: 'h-11 w-full max-w-11 text-base pointer-fine:h-8 pointer-fine:w-8 pointer-fine:text-sm',
  lg: 'h-11 w-full max-w-11 text-lg pointer-fine:h-9 pointer-fine:w-9 pointer-fine:text-base',
}

const DAY_LABEL: Intl.DateTimeFormatOptions = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }

const s = {
  root: 'flex flex-col gap-1',
  weekRow: 'grid grid-cols-7',
  weekDay:
    'flex items-center justify-center h-7 pointer-fine:h-auto text-xs pointer-fine:text-[11px] font-medium text-subtle-foreground',
  grid: 'grid grid-cols-7 gap-y-0.5 justify-items-center',
  cell: (size: DatePickerSize, state: DayState, extra?: string) =>
    cn(
      'flex items-center justify-center rounded-md transition-[background-color,color,box-shadow,font-size,font-weight] duration-150',
      SIZE[size],
      state.disabled ? 'text-subtle-foreground opacity-50 cursor-not-allowed' : 'cursor-pointer',
      !state.disabled && 'pointer-fine:hover:text-lg hover:font-semibold',
      !state.disabled && !state.selected && 'hover:bg-muted',
      state.outsideMonth && !state.selected && 'text-subtle-foreground',
      state.inRange && !state.selected && 'bg-primary-subtle text-primary-subtle-foreground rounded-none',
      state.selected && 'bg-primary text-primary-foreground shadow-none',
      state.today && 'rounded-full ring-2 ring-inset ring-orange-600 dark:ring-orange-400',
      extra
    ),
}

export function DayGrid({
  month,
  weekStartsOn = defaultWeekStart(),
  size = 'md',
  getDayState,
  dayClassName,
  onDayClick,
  onDayHover,
}: {
  month: Date
  weekStartsOn?: WeekStart
  size?: DatePickerSize
  getDayState: (date: Date) => DayState
  dayClassName?: (date: Date, state: DayState) => string | undefined
  onDayClick: (date: Date) => void
  onDayHover?: (date: Date) => void
}) {
  const days = buildMonthGrid(month, weekStartsOn)
  const labels = weekDayLabels(weekStartsOn)

  return (
    // Plain buttons, each named by its full date: a `grid` role would promise arrow-key
    // navigation this doesn't have, and a bare "15" tells a screen reader nothing.
    <div className={s.root}>
      <div className={s.weekRow} aria-hidden>
        {labels.map((label, i) => (
          <span key={i} className={s.weekDay}>
            {label}
          </span>
        ))}
      </div>
      <div className={s.grid}>
        {days.map((day) => {
          const state = {
            ...getDayState(day),
            outsideMonth: !isSameMonth(day, month),
          }
          return (
            <Button
              unstyled
              key={day.toISOString()}
              type="button"
              aria-label={day.toLocaleDateString(undefined, DAY_LABEL)}
              aria-pressed={!!state.selected}
              aria-current={state.today ? 'date' : undefined}
              disabled={state.disabled}
              onClick={() => onDayClick(day)}
              onMouseEnter={() => onDayHover?.(day)}
              className={s.cell(size, state, dayClassName?.(day, state))}
            >
              {day.getDate()}
            </Button>
          )
        })}
      </div>
    </div>
  )
}
