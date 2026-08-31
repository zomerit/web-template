import { cn } from '@internal/lib'
import { buildMonthGrid, isSameMonth, weekDayLabels } from './date-utils'
import { defaultWeekStart } from './week-start'
import type { DatePickerSize, DayState, WeekStart } from './types'
import { Button } from '../Button'

export type { DayState }

const SIZE: Record<DatePickerSize, string> = {
  sm: 'h-7 w-7 text-xs',
  md: 'h-8 w-8 text-sm',
  lg: 'h-9 w-9 text-base',
}

const s = {
  root: 'flex flex-col gap-1',
  weekRow: 'grid grid-cols-7',
  weekDay: 'flex items-center justify-center text-[11px] font-medium text-subtle-foreground',
  grid: 'grid grid-cols-7 gap-0.5',
  cell: (size: DatePickerSize, state: DayState, extra?: string) =>
    cn(
      'flex items-center justify-center rounded-md transition-[background-color,color,box-shadow,font-size,font-weight] duration-150',
      SIZE[size],
      state.disabled ? 'text-subtle-foreground opacity-50 cursor-not-allowed' : 'cursor-pointer',
      !state.disabled && 'hover:text-lg hover:font-semibold',
      !state.disabled && !state.selected && 'hover:bg-muted',
      state.outsideMonth && !state.selected && 'text-subtle-foreground',
      state.inRange && !state.selected && 'bg-primary-subtle text-primary-subtle-foreground rounded-none',
      state.selected && 'bg-primary text-primary-foreground shadow-none',
      state.today && !state.selected && 'ring-1 ring-primary ring-inset',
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
