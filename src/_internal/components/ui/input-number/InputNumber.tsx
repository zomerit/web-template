import { IconButton } from '../IconButton'
import { InputText } from '../input-text/InputText'
import { type InputNumberProps } from './types'
import { useNumberField } from './use-number-field'
import { cn, kitMessages } from '@internal/lib'
import type { KeyboardEvent } from 'react'
import { Add, Remove } from '@internal/ui/icons'
const ICON_SIZE: Record<NonNullable<InputNumberProps['size']>, 'xs' | 'sm' | 'md'> = {
  sm: 'xs',
  md: 'sm',
  lg: 'md',
}

const STEPPER_HEIGHT: Record<NonNullable<InputNumberProps['size']>, string> = {
  sm: 'h-8 pointer-coarse:min-h-11',
  md: 'h-9 pointer-coarse:min-h-11',
  lg: 'h-11',
}

const s = {
  root: 'inline-flex items-center gap-1.5',
  field: 'min-w-0 flex-1',
  steppers: (size: NonNullable<InputNumberProps['size']>) =>
    cn('flex items-center border border-input rounded-lg overflow-hidden', STEPPER_HEIGHT[size]),
  stepperButton:
    'flex items-center justify-center px-2 pointer-coarse:min-w-11 h-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-40 disabled:pointer-events-none',
}

export function InputNumber({
  value,
  defaultValue,
  onValueChange,
  min,
  max,
  float = false,
  precision = 2,
  step,
  steppers = false,
  icon,
  size = 'md',
  radius = 'medium',
  clearable = false,
  tintWhenFilled = false,
  invalid = false,
  placeholder,
  disabled,
  readOnly,
  name,
  id,
  'aria-describedby': ariaDescribedBy,
  'aria-label': ariaLabel,
  className,
}: InputNumberProps) {
  const resolvedStep = step ?? (float ? 10 ** -precision : 1)
  const {
    current,
    text,
    invalid: parseInvalid,
    handleTextChange,
    handleCommitFromText,
    stepBy,
    clear,
  } = useNumberField({
    value,
    defaultValue,
    onValueChange,
    min,
    max,
    float,
    precision,
  })

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      handleCommitFromText()
      return
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      stepBy(e.shiftKey ? resolvedStep * 10 : resolvedStep)
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      stepBy(e.shiftKey ? -resolvedStep * 10 : -resolvedStep)
      return
    }
    if (e.key === 'PageUp') {
      e.preventDefault()
      stepBy(resolvedStep * 10)
      return
    }
    if (e.key === 'PageDown') {
      e.preventDefault()
      stepBy(-resolvedStep * 10)
    }
  }

  const atMin = min !== undefined && current !== null && current <= min
  const atMax = max !== undefined && current !== null && current >= max

  return (
    <div className={cn(s.root, className)}>
      <InputText
        // Fills the root and shrinks with it: a width given to InputNumber (`w-24`) is the field's.
        className={s.field}
        id={id}
        aria-describedby={ariaDescribedBy}
        aria-label={ariaLabel}
        name={name}
        icon={icon}
        size={size}
        radius={radius}
        clearable={clearable}
        onClear={clear}
        tintWhenFilled={tintWhenFilled}
        invalid={invalid || parseInvalid}
        placeholder={placeholder}
        disabled={disabled}
        readOnly={readOnly}
        value={text}
        onValueChange={handleTextChange}
        onBlur={handleCommitFromText}
        onKeyDown={handleKeyDown}
        onWheel={(e) => e.currentTarget.blur()}
        inputMode={float ? 'decimal' : 'numeric'}
        role="spinbutton"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={current ?? undefined}
      />
      {steppers && (
        <div className={s.steppers(size)}>
          <IconButton
            type="button"
            aria-label={kitMessages().input.decrement}
            aria-hidden="true"
            disabled={disabled || readOnly || atMin}
            onClick={() => stepBy(-resolvedStep)}
            className={s.stepperButton}
            icon={Remove}
            iconSize={ICON_SIZE[size]}
          />
          <IconButton
            type="button"
            aria-label={kitMessages().input.increment}
            aria-hidden="true"
            disabled={disabled || readOnly || atMax}
            onClick={() => stepBy(resolvedStep)}
            className={s.stepperButton}
            icon={Add}
            iconSize={ICON_SIZE[size]}
          />
        </div>
      )}
    </div>
  )
}
