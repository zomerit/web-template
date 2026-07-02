import { cn } from '@internal/lib'
import { Icon } from '../Icon'
import { IconButton } from '../IconButton'
import { type InputTextProps, type InputTextSize, type InputTextRadius } from './types'
import { useState, type ComponentPropsWithoutRef } from 'react'
import { Close } from '@internal/ui/icons'
const SIZE: Record<InputTextSize, { field: string; text: string; icon: 'xs' | 'sm' | 'md' }> = {
  sm: { field: 'h-8', text: 'text-xs', icon: 'xs' },
  md: { field: 'h-9', text: 'text-sm', icon: 'sm' },
  lg: { field: 'h-11', text: 'text-base', icon: 'md' },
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
    disabled: boolean | undefined,
    multiline: boolean
  ) =>
    cn(
      'flex gap-1.5 border transition-colors duration-150',
      SIZE[size].text,
      multiline ? 'items-start py-2' : cn('items-center', SIZE[size].field),
      RADIUS[radius],
      tinted ? 'bg-primary-subtle text-primary-subtle-foreground border-primary-border' : 'bg-surface border-input',
      'focus-within:border-primary',
      invalid && 'border-destructive',
      disabled && 'opacity-50 pointer-events-none'
    ),
  icon: 'text-muted-foreground shrink-0',
  input: 'flex-1 min-w-0 bg-transparent outline-none text-foreground placeholder:text-subtle-foreground',
  textarea:
    'flex-1 min-w-0 bg-transparent outline-none text-foreground placeholder:text-subtle-foreground resize-y leading-relaxed',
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
  multiline = false,
  rows = 4,
  className,
  inputClassName,
  disabled,
  id,
  ...props
}: InputTextProps) {
  const [internalValue, setInternalValue] = useState(defaultValue ?? '')
  const current = value !== undefined ? value : internalValue
  const filled = current.length > 0
  // icon + clear affordances only apply to the single-line field.
  const hasIcon = !!icon && !multiline
  const showClear = clearable && filled && !multiline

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
        s.wrap(size, radius, tintWhenFilled && filled, invalid, disabled, multiline),
        s.paddingLeft(hasIcon),
        s.paddingRight(showClear),
        className
      )}
    >
      {hasIcon && <Icon icon={icon} size={SIZE[size].icon} className={s.icon} />}
      {multiline ? (
        <textarea
          id={id}
          value={current}
          onChange={(e) => handleChange(e.target.value)}
          disabled={disabled}
          aria-invalid={invalid || undefined}
          rows={rows}
          className={cn(s.textarea, inputClassName)}
          {...(props as unknown as ComponentPropsWithoutRef<'textarea'>)}
        />
      ) : (
        <input
          id={id}
          value={current}
          onChange={(e) => handleChange(e.target.value)}
          disabled={disabled}
          aria-invalid={invalid || undefined}
          className={cn(s.input, inputClassName)}
          {...props}
        />
      )}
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
