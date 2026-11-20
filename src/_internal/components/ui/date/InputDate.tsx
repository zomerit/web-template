import { cn, kitMessages } from '@internal/lib'
import { CalendarToday, Close } from '@internal/ui/icons'
import { useState } from 'react'
import { IconButton } from '../IconButton'
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '../Popover'
import { DatePicker } from './DatePicker'
import { TimePicker } from './TimePicker'
import { defaultFormat, format, tryParse, withTimeOf } from './date-utils'
import { type InputDateProps } from './types'
const SIZE: Record<NonNullable<InputDateProps['size']>, { field: string; icon: 'xs' | 'sm' | 'md' }> = {
  sm: { field: 'h-8 pointer-coarse:min-h-11 px-2.5 text-xs', icon: 'xs' },
  md: { field: 'h-9 pointer-coarse:min-h-11 px-3 text-sm', icon: 'sm' },
  lg: { field: 'h-11 px-3.5 text-base', icon: 'md' },
}

const RADIUS: Record<NonNullable<InputDateProps['radius']>, string> = {
  none: 'rounded-none',
  small: 'rounded',
  medium: 'rounded-lg',
  large: 'rounded-xl',
  full: 'rounded-full',
}

const s = {
  wrap: (size: NonNullable<InputDateProps['size']>, radius: NonNullable<InputDateProps['radius']>, invalid: boolean) =>
    cn(
      'flex items-center gap-1.5 border bg-surface border-input transition-colors duration-fast focus-within:border-primary focus-within:ring-2 focus-within:ring-ring',
      SIZE[size].field,
      RADIUS[radius],
      invalid && 'border-destructive'
    ),
  input: 'flex-1 min-w-0 bg-transparent outline-none text-foreground placeholder:text-subtle-foreground',
  button:
    'hit-area shrink-0 flex items-center justify-center w-6 h-6 text-primary hover:text-primary hover:bg-transparent dark:hover:bg-transparent transition-colors',
  // A small round ×; hit-area keeps the 44px touch target without growing the field.
  clear:
    'hit-area shrink-0 flex items-center justify-center w-5 h-5 pointer-coarse:min-w-0 pointer-coarse:min-h-0 rounded-full text-muted-foreground hover:text-foreground transition-colors',
  popoverBody: (withTimePicker: boolean) => cn(withTimePicker && 'flex items-center gap-3 [&>:first-child]:flex-1'),
  timeSide: 'mt-0 border-t-0 pt-0 border-s ps-3',
}

export function InputDate({
  value,
  defaultValue,
  onValueChange,
  withTime = false,
  format: pattern,
  placeholder,
  min,
  max,
  disabled,
  required = false,
  size = 'md',
  radius = 'medium',
  className,
  weekStartsOn,
  invalid: invalidProp = false,
  id,
  'aria-describedby': ariaDescribedBy,
}: InputDateProps) {
  const fmt = pattern ?? defaultFormat(withTime)
  const [internalValue, setInternalValue] = useState<Date | null>(defaultValue ?? null)
  const current = value !== undefined ? value : internalValue
  const [text, setText] = useState(current ? format(current, fmt) : '')
  const [invalid, setInvalid] = useState(false)
  const [open, setOpen] = useState(false)
  const [timeDraft] = useState(() => defaultValue ?? value ?? new Date())
  const timeValue = current ?? timeDraft
  // Typed-but-uncommitted text counts too, so the × also empties a half-typed date.
  const showClear = !required && !disabled && (current !== null || text !== '')

  function commit(next: Date | null) {
    if (value === undefined) setInternalValue(next)
    onValueChange?.(next)
    setText(next ? format(next, fmt) : '')
    setInvalid(false)
  }

  function handleBlur() {
    if (text.trim() === '') {
      if (current !== null) commit(null)
      return
    }
    const parsed = tryParse(text, fmt, current ?? new Date())
    if (!parsed) {
      setInvalid(true)
      return
    }
    commit(parsed)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div className={cn(s.wrap(size, radius, invalid || invalidProp), className)}>
          <PopoverTrigger asChild>
            <IconButton
              type="button"
              aria-label={kitMessages().date.chooseDate}
              aria-haspopup="dialog"
              aria-expanded={open}
              disabled={disabled}
              className={s.button}
              icon={CalendarToday}
              iconSize={SIZE[size].icon}
            />
          </PopoverTrigger>
          <input
            id={id}
            aria-describedby={ariaDescribedBy}
            value={text}
            placeholder={placeholder ?? fmt}
            disabled={disabled}
            onChange={(e) => setText(e.target.value)}
            onBlur={handleBlur}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleBlur()
            }}
            aria-invalid={invalid || invalidProp || undefined}
            aria-required={required || undefined}
            className={s.input}
          />
          {showClear && (
            <IconButton
              type="button"
              aria-label={kitMessages().date.clearDate}
              onClick={() => commit(null)}
              className={s.clear}
              icon={Close}
              iconSize={SIZE[size].icon}
            />
          )}
        </div>
      </PopoverAnchor>
      <PopoverContent className="w-auto max-md:w-[calc(100vw-16px)] p-3">
        <div className={s.popoverBody(withTime)}>
          <DatePicker
            mode="single"
            value={current}
            onValueChange={(d) => {
              if (!d) return commit(null)
              commit(withTime ? withTimeOf(d, timeValue) : d)
              if (!withTime) setOpen(false)
            }}
            min={min}
            max={max}
            weekStartsOn={weekStartsOn}
            size={size}
          />
          {withTime && (
            <TimePicker
              inline
              value={timeValue}
              onChange={(d) => commit(d)}
              onConfirm={() => setOpen(false)}
              disabled={disabled}
              className={s.timeSide}
            />
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
