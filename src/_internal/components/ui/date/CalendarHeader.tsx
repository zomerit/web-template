import { format } from 'date-fns'
import { cn } from '@internal/lib'
import { IconButton } from '../IconButton'
import { Button } from '../Button'
import { ChevronLeft, ChevronRight } from '@internal/ui/icons'

const s = {
  root: 'flex items-center justify-between mb-2',
  nav: 'flex items-center justify-center w-7 h-7 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer',
  label: 'text-sm font-semibold text-foreground hover:bg-muted rounded-md px-2 py-1 transition-colors cursor-pointer',
}

export function CalendarHeader({
  month,
  onPrev,
  onNext,
  onLabelClick,
  className,
}: {
  month: Date
  onPrev: () => void
  onNext: () => void
  onLabelClick: () => void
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
      <Button unstyled type="button" aria-label="Choose month and year" onClick={onLabelClick} className={s.label}>
        {format(month, 'MMMM yyyy')}
      </Button>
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
