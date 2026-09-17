import { format } from 'date-fns'
import { cn } from '@internal/lib'
import { IconButton } from '../IconButton'
import { Button } from '../Button'
import { ChevronLeft, ChevronRight } from '@internal/ui/icons'

const s = {
  root: 'flex items-center justify-between mb-2',
  nav: 'flex items-center justify-center w-10 h-10 sm:w-7 sm:h-7 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer',
  caption: 'flex items-center gap-0.5',
  today:
    'flex items-center justify-center w-10 h-10 sm:w-7 sm:h-7 rounded-md hover:bg-muted transition-colors cursor-pointer',
  todayDot: 'block w-3.5 h-3.5 sm:w-3 sm:h-3 rounded-full ring-2 ring-inset ring-orange-500 dark:ring-orange-400',
  label:
    'text-base sm:text-sm font-semibold text-foreground hover:bg-muted rounded-md px-3 py-2 sm:px-2 sm:py-1 transition-colors cursor-pointer',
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
        aria-label="Previous month"
        onClick={onPrev}
        className={s.nav}
        icon={ChevronLeft}
        iconSize="sm"
      />
      <div className={s.caption}>
        {onToday && (
          <Button unstyled type="button" aria-label="Go to today" title="Today" onClick={onToday} className={s.today}>
            <span className={s.todayDot} />
          </Button>
        )}
        <Button unstyled type="button" aria-label="Choose month and year" onClick={onLabelClick} className={s.label}>
          {format(month, 'MMM yyyy')}
        </Button>
      </div>
      <IconButton
        type="button"
        aria-label="Next month"
        onClick={onNext}
        className={s.nav}
        icon={ChevronRight}
        iconSize="sm"
      />
    </div>
  )
}
