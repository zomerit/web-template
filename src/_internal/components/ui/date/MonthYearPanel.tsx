import { cn, kitMessages } from '@internal/lib'
import { Button } from '../Button'
import { IconButton } from '../IconButton'
import { ChevronLeft, ChevronRight } from '@internal/ui/icons'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const s = {
  root: 'flex flex-col gap-2',
  yearRow: 'flex items-center justify-center gap-3',
  yearNav:
    'flex items-center justify-center w-11 h-11 pointer-fine:w-7 pointer-fine:h-7 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer',
  year: 'text-base pointer-fine:text-sm font-semibold text-foreground w-14 text-center',
  monthGrid: 'grid grid-cols-3 gap-1.5',
  month: (active: boolean) =>
    cn(
      'h-12 pointer-fine:h-9 rounded-md text-base pointer-fine:text-sm transition-colors cursor-pointer',
      active ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-muted'
    ),
}

export function MonthYearPanel({
  year,
  month,
  fromYear,
  toYear,
  onYearChange,
  onMonthPick,
}: {
  year: number
  month: number
  fromYear: number
  toYear: number
  onYearChange: (year: number) => void
  onMonthPick: (month: number) => void
}) {
  return (
    <div className={s.root}>
      <div className={s.yearRow}>
        <IconButton
          type="button"
          aria-label={kitMessages().date.previousYear}
          disabled={year <= fromYear}
          onClick={() => onYearChange(year - 1)}
          className={s.yearNav}
          icon={ChevronLeft}
          iconSize="md"
        />
        <span className={s.year}>{year}</span>
        <IconButton
          type="button"
          aria-label={kitMessages().date.nextYear}
          disabled={year >= toYear}
          onClick={() => onYearChange(year + 1)}
          className={s.yearNav}
          icon={ChevronRight}
          iconSize="md"
        />
      </div>
      <div className={s.monthGrid}>
        {MONTHS.map((label, i) => (
          <Button unstyled key={label} type="button" onClick={() => onMonthPick(i)} className={s.month(i === month)}>
            {label}
          </Button>
        ))}
      </div>
    </div>
  )
}
