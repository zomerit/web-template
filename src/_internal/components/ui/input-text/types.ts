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

  /** Show a trailing ✕ that clears the field when it has a value. Default false. */
  clearable?: boolean
  /** Called when the ✕ is pressed (after the value is cleared to ''). */
  onClear?: () => void

  /** Tint the field background when it has a value (filter affordance). */
  tintWhenFilled?: boolean

  /** Invalid state — red border + aria-invalid. */
  invalid?: boolean

  className?: string
  inputClassName?: string
}
