import { cn } from '@internal/lib'
import { buildMonthGrid, isSameMonth, weekDayLabels } from './date-utils'
import { defaultWeekStart } from './week-start'
import type { DatePickerSize, DayState, WeekStart } from './types'
import { Button } from '../Button'

export type { DayState }

const SIZE: Record<DatePickerSize, string> = {
  sm: 'h-9 w-9 text-sm sm:h-7 sm:w-7 sm:text-xs',
  md: 'h-10 w-10 text-base sm:h-8 sm:w-8 sm:text-sm',
  lg: 'h-10 w-10 text-lg sm:h-9 sm:w-9 sm:text-base',
}

const s = {
  root: 'flex flex-col gap-1',
  weekRow: 'grid grid-cols-7',
  weekDay: 'flex items-center justify-center h-7 sm:h-auto text-xs sm:text-[11px] font-medium text-subtle-foreground',
  grid: 'grid grid-cols-7 gap-0.5 justify-items-center',
  cell: (size: DatePickerSize, state: DayState, extra?: string) =>
    cn(
      'flex items-center justify-center rounded-md transition-[background-color,color,box-shadow,font-size,font-weight] duration-150',
      SIZE[size],
      state.disabled ? 'text-subtle-foreground opacity-50 cursor-not-allowed' : 'cursor-pointer',
      !state.disabled && 'sm:hover:text-lg hover:font-semibold',
      !state.disabled && !state.selected && 'hover:bg-muted',
      state.outsideMonth && !state.selected && 'text-subtle-foreground',
      state.inRange && !state.selected && 'bg-primary-subtle text-primary-subtle-foreground rounded-none',
      state.selected && 'bg-primary text-primary-foreground shadow-none',
      state.today && 'rounded-full ring-2 ring-inset ring-orange-500 dark:ring-orange-400',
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
    <div className={s.root} role="grid">
      <div className={s.weekRow}>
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
              role="gridcell"
              aria-selected={state.selected}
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
