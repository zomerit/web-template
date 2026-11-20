import { cn, kitMessages } from '@internal/lib'
import { IconButton } from '../IconButton'
import { Button } from '../Button'
import { ChevronLeft, ChevronRight } from '@internal/ui/icons'

const s = {
  root: 'flex min-w-0 items-center gap-1 overflow-x-auto',
  page: (active: boolean) =>
    cn(
      'flex items-center justify-center w-7 h-7 pointer-coarse:size-11 rounded-md text-xs transition-colors',
      active ? 'font-bold text-foreground' : 'font-medium text-muted-foreground hover:bg-muted hover:text-foreground'
    ),
  ellipsis: 'flex items-center justify-center w-7 h-7 pointer-coarse:w-5 text-xs text-muted-foreground',
}

function pageList(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages = new Set<number>([1, 2, total - 1, total, current - 1, current, current + 1])
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b)
  const result: (number | 'ellipsis')[] = []
  let prev = 0
  for (const p of sorted) {
    if (prev && p - prev > 1) result.push('ellipsis')
    result.push(p)
    prev = p
  }
  return result
}

export type DataTablePaginationProps = {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
}

export function DataTablePagination({ page, totalPages, onPageChange }: DataTablePaginationProps) {
  return (
    <nav aria-label={kitMessages().dataTable.pagination} className={s.root}>
      <IconButton
        icon={ChevronLeft}
        size="sm"
        aria-label={kitMessages().dataTable.previousPage}
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      />
      {pageList(page, totalPages).map((p, i) =>
        p === 'ellipsis' ? (
          <span key={`e${i}`} aria-hidden className={s.ellipsis}>
            …
          </span>
        ) : (
          <Button
            unstyled
            key={p}
            type="button"
            aria-label={kitMessages().dataTable.page(p)}
            aria-current={p === page ? 'page' : undefined}
            className={s.page(p === page)}
            onClick={() => onPageChange(p)}
          >
            {p}
          </Button>
        )
      )}
      <IconButton
        icon={ChevronRight}
        size="sm"
        aria-label={kitMessages().dataTable.nextPage}
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      />
    </nav>
  )
}
