import { Icon } from '@internal/ui'
import { Check, Close } from '@internal/ui/icons'
import type { CellView } from '@internal/lib/access/editor-model'
import { cn, kitMessages } from '@internal/lib'

type Props = {
  view: CellView
  label: string
  disabled?: boolean
  /** The roving tab stop: only one cell in the grid is in the tab order. */
  tabbable: boolean
  row: number
  col: number
  onActivate(): void
  onFocus(): void
}

/** A cell's state as a screen reader hears it, in the app's language. */
const stateText = (state: 'none' | 'allow' | 'deny') =>
  ({ none: kitMessages().access.cellNone, allow: kitMessages().access.cellAllow, deny: kitMessages().access.cellDeny })[
    state
  ]

/**
 * One checkbox-like cell. Allow is a tick, Deny a cross — differing by shape, not colour alone
 * (WCAG 1.4.1). An implied state is shown fainter and can't be toggled: it follows from another cell.
 */
export function AccessCell({ view, label, disabled, tabbable, row, col, onActivate, onFocus }: Props) {
  const inert = disabled || view.implied
  return (
    <button
      type="button"
      data-cell={`${row}:${col}`}
      tabIndex={tabbable ? 0 : -1}
      aria-label={`${label}: ${stateText(view.state)}${view.implied ? kitMessages().access.cellImplied : ''}`}
      aria-disabled={inert || undefined}
      onFocus={onFocus}
      onClick={() => !inert && onActivate()}
      className={cn(
        'flex size-8 items-center justify-center rounded-md border border-input bg-surface outline-none transition-colors',
        'focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11',
        inert ? 'cursor-default' : 'cursor-pointer hover:border-primary',
        view.state === 'allow' && 'text-success',
        view.state === 'deny' && 'text-destructive',
        view.implied && 'opacity-50',
        disabled && 'opacity-40'
      )}
    >
      {view.state === 'allow' && <Icon icon={Check} size="sm" aria-hidden />}
      {view.state === 'deny' && <Icon icon={Close} size="sm" aria-hidden />}
    </button>
  )
}
