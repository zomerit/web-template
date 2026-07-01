import { cn } from '@internal/lib'
import { Icon } from '../Icon'
import { IconButton } from '../IconButton'
import { type InputTextProps, type InputTextSize, type InputTextRadius } from './types'
import { useState } from 'react'
import { Close } from '@internal/ui/icons'
const SIZE: Record<InputTextSize, { field: string; icon: 'xs' | 'sm' | 'md' }> = {
  sm: { field: 'h-8 text-xs', icon: 'xs' },
  md: { field: 'h-9 text-sm', icon: 'sm' },
  lg: { field: 'h-11 text-base', icon: 'md' },
}

const RADIUS: Record<InputTextRadius, string> = {
  none: 'rounded-none',
  small: 'rounded',
  medium: 'rounded-lg',
  large: 'rounded-xl',
  full: 'rounded-full',
}

const s = {
  wrap: (
    size: InputTextSize,
    radius: InputTextRadius,
    tinted: boolean,
    invalid: boolean,
    disabled: boolean | undefined
  ) =>
    cn(
      'flex items-center gap-1.5 border transition-colors duration-150',
      SIZE[size].field,
      RADIUS[radius],
      tinted ? 'bg-primary-subtle text-primary-subtle-foreground border-primary-border' : 'bg-surface border-input',
      'focus-within:border-primary',
      invalid && 'border-destructive',
      disabled && 'opacity-50 pointer-events-none'
    ),
  icon: 'text-muted-foreground shrink-0',
  input: 'flex-1 min-w-0 bg-transparent outline-none text-foreground placeholder:text-subtle-foreground',
  clear: 'shrink-0 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors',
  paddingLeft: (hasIcon: boolean) => (hasIcon ? 'pl-2.5' : 'pl-3'),
  paddingRight: (hasClear: boolean) => (hasClear ? 'pr-2' : 'pr-3'),
}

export function InputText({
  value,
  defaultValue,
  onValueChange,
  icon,
  size = 'md',
  radius = 'medium',
  clearable = false,
  onClear,
  tintWhenFilled = false,
  invalid = false,
  className,
  inputClassName,
  disabled,
  id,
  ...props
}: InputTextProps) {
  const [internalValue, setInternalValue] = useState(defaultValue ?? '')
  const current = value !== undefined ? value : internalValue
  const filled = current.length > 0
  const showClear = clearable && filled

  function handleChange(next: string) {
    if (value === undefined) setInternalValue(next)
    onValueChange?.(next)
  }

  function handleClear() {
    handleChange('')
    onClear?.()
  }

  return (
    <div
      className={cn(
        s.wrap(size, radius, tintWhenFilled && filled, invalid, disabled),
        s.paddingLeft(!!icon),
        s.paddingRight(showClear),
        className
      )}
    >
      {icon && <Icon icon={icon} size={SIZE[size].icon} className={s.icon} />}
      <input
        id={id}
        value={current}
        onChange={(e) => handleChange(e.target.value)}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        className={cn(s.input, inputClassName)}
        {...props}
      />
      {showClear && (
        <IconButton
          type="button"
          aria-label="Clear"
          onClick={handleClear}
          className={s.clear}
          icon={Close}
          iconSize={SIZE[size].icon}
        />
      )}
    </div>
  )
}
