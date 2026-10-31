import type { AppIcon } from '@internal/ui/icons'
import type { InputTextRadius, InputTextSize } from '../input-text/types'

export type InputNumberProps = {
  value?: number | null
  defaultValue?: number | null
  onValueChange?: (value: number | null) => void

  // ── range ──
  /** Inclusive lower bound; value is clamped to it on commit. */
  min?: number
  /** Inclusive upper bound; value is clamped to it on commit. */
  max?: number

  // ── floating point ──
  /** Allow a decimal part. Default false (integer-only). */
  float?: boolean
  /** Max fraction digits when float. Default 2. Ignored when float is false. */
  precision?: number

  // ── step ──
  /** Increment for steppers / arrow keys. Default 1 (or 10^-precision when float). */
  step?: number
  /** Render trailing −/+ stepper buttons. Default false. */
  steppers?: boolean

  // ── presentation (forwarded to InputText, 0018) ──
  icon?: AppIcon
  size?: InputTextSize
  radius?: InputTextRadius
  clearable?: boolean
  tintWhenFilled?: boolean
  invalid?: boolean
  placeholder?: string
  disabled?: boolean
  readOnly?: boolean
  name?: string
  /** Wire a `<label htmlFor>` and a hint/error to the field (Form does both — WCAG 1.3.1, 3.3.1). */
  id?: string
  'aria-describedby'?: string
  /** The field's name for a screen reader when no `<label>` names it (a table cell, a toolbar). */
  'aria-label'?: string
  className?: string
}
