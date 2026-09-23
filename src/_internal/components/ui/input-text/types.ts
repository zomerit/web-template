import { type ComponentPropsWithoutRef } from 'react'
import type { AppIcon } from '@internal/ui/icons'
export type InputTextSize = 'sm' | 'md' | 'lg'
export type InputTextRadius = 'none' | 'small' | 'medium' | 'large' | 'full'

export type InputTextProps = Omit<ComponentPropsWithoutRef<'input'>, 'size' | 'value' | 'defaultValue' | 'onChange'> & {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void

  /** Leading icon — passed as a component, rendered via <Icon> (web.md). */
  icon?: AppIcon

  size?: InputTextSize
  radius?: InputTextRadius

  /**
   * Render a multi-line field (maps to a resizable <textarea>). The field grows
   * to `rows` lines tall and keeps the same border/focus/size vocabulary as the
   * single-line input. `icon` and `clearable` are ignored in multiline mode.
   */
  multiline?: boolean
  /** Initial visible rows when `multiline`. Default 4. */
  rows?: number

  /** Show a trailing ✕ that clears the field when it has a value. Default false. */
  clearable?: boolean
  /** Called when the ✕ is pressed (after the value is cleared to ''). */
  onClear?: () => void

  /**
   * For `type="password"`, show a trailing eye toggle that reveals the value as plain text.
   * Ignored for any other `type`. Default false.
   */
  revealable?: boolean

  /** Tint the field background when it has a value (filter affordance). */
  tintWhenFilled?: boolean

  /** Invalid state — red border + aria-invalid. */
  invalid?: boolean

  className?: string
  inputClassName?: string
}
