import { cn, kitMessages } from '@internal/lib'
import { Icon } from '../../Icon'
import { Popover, PopoverContent, PopoverTrigger } from '../../Popover'
import { DatePicker } from '../../date/DatePicker'
import { weekBounds, weekRangeLabel } from '../../date/date-utils'
import { type WeekValue } from '../../date/types'
import { Button } from '../../Button'
import { IconButton } from '../../IconButton'
import { useState } from 'react'
import { addDays } from 'date-fns'
import { CalendarToday, ChevronLeft, ChevronRight, Close } from '@internal/ui/icons'
const s = {
  wrap: (tinted: boolean) =>
    cn(
      'inline-flex items-center gap-1 h-8 px-1 pointer-coarse:px-0 rounded-lg border text-xs transition-colors duration-fast',
      tinted ? 'bg-primary-subtle text-primary-subtle-foreground border-primary-border' : 'bg-surface border-input'
    ),
  step: 'shrink-0 flex items-center justify-center w-6 h-6 pointer-coarse:size-11 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors',
  label: (empty: boolean) => cn('px-1 whitespace-nowrap', empty && 'text-subtle-foreground'),
  trigger:
    'shrink-0 flex items-center justify-center w-6 h-6 pointer-coarse:size-11 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors',
}

export type WeekFieldProps = {
  /** Epoch ms of the week's first day. */
  value?: number
  placeholder: string
  weekStartsOn?: 0 | 1
  onValueChange: (value: number | undefined) => void
}

export function WeekField({ value, placeholder, weekStartsOn = 1, onValueChange }: WeekFieldProps) {
  const [open, setOpen] = useState(false)
  const week: WeekValue | null = value !== undefined ? weekBounds(new Date(value), weekStartsOn) : null

  function step(days: number) {
    const base = week ? week.start : new Date()
    const next = weekBounds(addDays(base, days), weekStartsOn)
    onValueChange(next.start.getTime())
  }

  return (
    <div className={s.wrap(!!week)}>
      <IconButton
        type="button"
        aria-label={kitMessages().dataTable.previousWeek}
        className={s.step}
        onClick={() => step(-7)}
        icon={ChevronLeft}
        iconSize="xs"
      />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button unstyled type="button" className={s.label(!week)}>
            {week ? weekRangeLabel(week) : placeholder}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto max-md:w-[calc(100vw-16px)] p-3">
          <DatePicker
            mode="week"
            value={week}
            onValueChange={(w) => {
              onValueChange(w ? w.start.getTime() : undefined)
              setOpen(false)
            }}
            weekStartsOn={weekStartsOn}
          />
        </PopoverContent>
      </Popover>
      <IconButton
        type="button"
        aria-label={kitMessages().dataTable.nextWeek}
        className={s.step}
        onClick={() => step(7)}
        icon={ChevronRight}
        iconSize="xs"
      />
      {week && (
        <IconButton
          type="button"
          aria-label={kitMessages().common.clear}
          className={s.trigger}
          onClick={() => onValueChange(undefined)}
          icon={Close}
          iconSize="xs"
        />
      )}
      {!week && (
        <span className={s.trigger}>
          <Icon icon={CalendarToday} size="xs" />
        </span>
      )}
    </div>
  )
}
