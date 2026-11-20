import { format } from 'date-fns'
import { cn, kitMessages } from '@internal/lib'
import { IconButton } from '../IconButton'
import { Button } from '../Button'
import { ArrowBackIosNew, ArrowForwardIos } from '@internal/ui/icons'

const s = {
  root: 'flex items-center justify-between mb-2',
  // Big round targets either side of the caption: they're the most-tapped control after the days.
  nav: 'flex items-center justify-center w-12 h-12 pointer-fine:w-9 pointer-fine:h-9 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground active:scale-[0.96] transition-[background-color,color,transform] cursor-pointer',
  caption: 'flex items-center gap-0.5',
  today:
    'flex items-center justify-center w-11 h-11 pointer-fine:w-9 pointer-fine:h-9 rounded-md hover:bg-muted transition-colors cursor-pointer',
  todayDot:
    'block w-7 h-7 pointer-fine:w-6 pointer-fine:h-6 rounded-full ring-2 ring-inset ring-orange-600 dark:ring-orange-400',
  label:
    'text-base pointer-fine:text-sm font-semibold text-foreground hover:bg-muted rounded-md px-3 py-2 pointer-fine:px-2 pointer-fine:py-1 transition-colors cursor-pointer',
}

export function CalendarHeader({
  month,
  onPrev,
  onNext,
  onLabelClick,
  onToday,
  className,
}: {
  month: Date
  onPrev: () => void
  onNext: () => void
  onLabelClick: () => void
  /** Shown as an orange circle left of the caption; omit to hide it (e.g. already on today's month). */
  onToday?: () => void
  className?: string
}) {
  return (
    <div className={cn(s.root, className)}>
      <IconButton
        type="button"
        aria-label={kitMessages().date.previousMonth}
        onClick={onPrev}
        className={s.nav}
        icon={ArrowBackIosNew}
        iconSize="md"
      />
      <div className={s.caption}>
        {onToday && (
          <Button
            unstyled
            type="button"
            aria-label={kitMessages().date.goToToday}
            title={kitMessages().common.today}
            onClick={onToday}
            className={s.today}
          >
            <span className={s.todayDot} />
          </Button>
        )}
        <Button
          unstyled
          type="button"
          aria-label={kitMessages().date.chooseMonthAndYear}
          onClick={onLabelClick}
          className={s.label}
        >
          {format(month, 'MMM yyyy')}
        </Button>
      </div>
      <IconButton
        type="button"
        aria-label={kitMessages().date.nextMonth}
        onClick={onNext}
        className={s.nav}
        icon={ArrowForwardIos}
        iconSize="md"
      />
    </div>
  )
}
