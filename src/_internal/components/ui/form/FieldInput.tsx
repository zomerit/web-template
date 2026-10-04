import { InputText } from '../input-text/InputText'
import { InputNumber } from '../input-number/InputNumber'
import { InputDate } from '../date/InputDate'
import { ColorPicker } from '../ColorPicker'
import { Select } from '../select/Select'
import type { Field, FieldSize } from './types'
import { s } from './form-styles'

type FieldInputProps<T> = {
  field: Field<T>
  draft: T
  value: unknown
  invalid: boolean
  disabled: boolean
  size: FieldSize
  /** Wired to the field's `<label htmlFor>` and its error / comment (WCAG 1.3.1, 3.3.1). */
  id: string
  describedBy?: string
  onChange: (value: unknown) => void
  onBlur: () => void
}

/**
 * Maps a `Field.type` to the matching `@internal/ui` primitive (0016–0019).
 * Never hand-rolls a raw `<input>`/`<select>` — that's the whole point of the
 * schema: one type → one on-theme, token-bound editor.
 */
export function FieldInput<T>({
  field,
  draft,
  value,
  invalid,
  disabled,
  size,
  id,
  describedBy,
  onChange,
  onBlur,
}: FieldInputProps<T>) {
  const type = field.type ?? 'text'
  const a11y = { id, 'aria-describedby': describedBy }

  if (type === 'custom') {
    return <>{field.input?.({ value, onChange, draft, invalid, disabled, ...a11y })}</>
  }

  if (type === 'textarea') {
    return (
      <InputText
        {...a11y}
        multiline
        rows={field.rows ?? 4}
        value={(value as string) ?? ''}
        onValueChange={(v) => onChange(v)}
        placeholder={field.placeholder}
        disabled={disabled}
        invalid={invalid}
        size={size}
        className={s.field.control}
        onBlur={onBlur}
      />
    )
  }

  if (type === 'number') {
    return (
      <InputNumber
        {...a11y}
        value={(value as number | null) ?? null}
        onValueChange={(v) => onChange(v)}
        min={field.min}
        max={field.max}
        step={field.step}
        float={field.float}
        precision={field.precision}
        placeholder={field.placeholder}
        disabled={disabled}
        invalid={invalid}
        size={size}
        className={s.field.control}
      />
    )
  }

  if (type === 'date' || type === 'datetime') {
    return (
      <InputDate
        {...a11y}
        value={(value as Date | null) ?? null}
        onValueChange={(v) => onChange(v)}
        withTime={type === 'datetime'}
        placeholder={field.placeholder}
        disabled={disabled}
        clearable={!field.required}
        size={size}
        className={s.field.control}
      />
    )
  }

  if (type === 'color') {
    return (
      <ColorPicker
        {...a11y}
        value={(value as string) ?? ''}
        onValueChange={(v) => onChange(v)}
        onBlur={onBlur}
        placeholder={field.placeholder ?? '#ffffff'}
        disabled={disabled}
        invalid={invalid}
        className={s.field.control}
      />
    )
  }

  if (type === 'select') {
    return (
      <Select
        {...a11y}
        items={(field.options ?? []).map((o) => ({ label: o.label, value: o.value, disabled: o.disabled }))}
        value={(value as string | undefined) ?? undefined}
        onValueChange={(v) => onChange(v)}
        placeholder={field.placeholder ?? 'Select…'}
        disabled={disabled}
        clearable={!field.required}
        size={size}
        className={s.field.control}
      />
    )
  }

  if (type === 'multi-select') {
    return (
      <Select
        {...a11y}
        multiple
        items={(field.options ?? []).map((o) => ({ label: o.label, value: o.value, disabled: o.disabled }))}
        value={Array.isArray(value) ? (value as string[]) : value == null || value === '' ? [] : [String(value)]}
        onValueChange={(v) => onChange(v)}
        placeholder={field.placeholder ?? 'Select…'}
        disabled={disabled}
        size={size}
        className={s.field.control}
      />
    )
  }

  // text (default)
  return (
    <InputText
      {...a11y}
      value={(value as string) ?? ''}
      onValueChange={(v) => onChange(v)}
      placeholder={field.placeholder}
      disabled={disabled}
      invalid={invalid}
      size={size}
      className={s.field.control}
      onBlur={onBlur}
    />
  )
}
