import { cn, kitMessages } from '@internal/lib'
import { Icon } from '../Icon'
import { IconButton } from '../IconButton'
import { type InputTextProps, type InputTextSize, type InputTextRadius } from './types'
import { useState, type ComponentPropsWithoutRef } from 'react'
import { Close, Visibility, VisibilityOff } from '@internal/ui/icons'
const SIZE: Record<InputTextSize, { field: string; text: string; icon: 'xs' | 'sm' | 'md' }> = {
  // 44px under a finger (WCAG 2.5.5); a mouse keeps the dense sizes.
  sm: { field: 'h-8 pointer-coarse:min-h-11', text: 'text-xs', icon: 'xs' },
  md: { field: 'h-9 pointer-coarse:min-h-11', text: 'text-sm', icon: 'sm' },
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
      'flex gap-1.5 border transition-colors duration-fast',
      SIZE[size].text,
      multiline ? 'items-start py-2' : cn('items-center', SIZE[size].field),
      RADIUS[radius],
      tinted ? 'bg-primary-subtle text-primary-subtle-foreground border-primary-border' : 'bg-surface border-input',
      // A 2px ring, not just a border tint: WCAG 2.4.13 wants a 2px, 3:1 focus indicator.
      'focus-within:border-primary focus-within:ring-2 focus-within:ring-ring',
      invalid && 'border-destructive',
      disabled && 'opacity-50 pointer-events-none'
    ),
  icon: 'text-muted-foreground shrink-0',
  // Fills the field's height, so a tap anywhere on the 44px field lands in the input.
  input: 'flex-1 min-w-0 self-stretch bg-transparent outline-none text-foreground placeholder:text-subtle-foreground',
  textarea:
    'flex-1 min-w-0 bg-transparent outline-none text-foreground placeholder:text-subtle-foreground resize-y leading-relaxed',
  clear: 'shrink-0 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors',
  paddingLeft: (hasIcon: boolean) => (hasIcon ? 'ps-2.5' : 'ps-3'),
  paddingRight: (hasClear: boolean) => (hasClear ? 'pe-2' : 'pe-3'),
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
  revealable = false,
  tintWhenFilled = false,
  invalid = false,
  multiline = false,
  rows = 4,
  className,
  inputClassName,
  disabled,
  id,
  type,
  ...props
}: InputTextProps) {
  const [internalValue, setInternalValue] = useState(defaultValue ?? '')
  const [revealed, setRevealed] = useState(false)
  const current = value !== undefined ? value : internalValue
  const filled = current.length > 0
  // icon + clear/reveal affordances only apply to the single-line field.
  const hasIcon = !!icon && !multiline
  const showClear = clearable && filled && !multiline
  const showReveal = revealable && type === 'password' && !multiline
  const effectiveType = showReveal && revealed ? 'text' : type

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
        s.paddingRight(showClear || showReveal),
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
          type={effectiveType}
          value={current}
          onChange={(e) => handleChange(e.target.value)}
          disabled={disabled}
          aria-invalid={invalid || undefined}
          className={cn(s.input, inputClassName)}
          {...props}
        />
      )}
      {showReveal && (
        <IconButton
          type="button"
          aria-label={revealed ? kitMessages().input.hideValue : kitMessages().input.showValue}
          onClick={() => setRevealed((prev) => !prev)}
          className={s.clear}
          icon={revealed ? VisibilityOff : Visibility}
          iconSize={SIZE[size].icon}
        />
      )}
      {showClear && (
        <IconButton
          type="button"
          aria-label={kitMessages().common.clear}
          onClick={handleClear}
          className={s.clear}
          icon={Close}
          iconSize={SIZE[size].icon}
        />
      )}
    </div>
  )
}
