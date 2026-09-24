import { Icon } from '../Icon'
import { Check, Error as ErrorGlyph, Warning } from '../icons'
import type { PanelStatus } from './types'

const GLYPH = { complete: Check, error: ErrorGlyph, warning: Warning } as const

const s = {
  glyph: {
    complete: 'inline-flex shrink-0 text-success',
    error: 'inline-flex shrink-0 text-destructive',
    warning: 'inline-flex shrink-0 text-warning',
  } satisfies Record<PanelStatus, string>,
}

/** A panel status as a glyph plus a visually hidden label — never color alone. */
export function StatusGlyph({ status, label }: { status: PanelStatus; label: string }) {
  return (
    <span className={s.glyph[status]} data-part="status">
      <Icon icon={GLYPH[status]} size="sm" aria-hidden />
      <span className="sr-only">{label}</span>
    </span>
  )
}
