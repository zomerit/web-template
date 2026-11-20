import { InputText } from '../input-text/InputText'
import { InputNumber } from '../input-number/InputNumber'
import { InputDate } from '../date/InputDate'
import { ColorPicker } from '../ColorPicker'
import { Select } from '../select/Select'
import { Switch } from '../Switch'
import { RadioGroup } from '../radio-group/RadioGroup'
import { TimePicker } from '../date/TimePicker'
import { RichTextEditor } from '../rich-text-editor/RichTextEditor'
import { Flex } from '../layout/Flex'
import { Text } from '../typography/Text'
import { FileField } from './FileField'
import { currencyDigits, currencySymbol, dateToTime, timeToDate } from './field-checks'
import type { Field, FieldSize } from './types'
import { s } from './form-styles'
import { kitMessages, locale } from '@internal/lib'

/** The keyboard, autofill and input type of the typed text fields. */
const TEXT_KINDS = {
  email: { type: 'email', inputMode: 'email', autoComplete: 'email' },
  tel: { type: 'tel', inputMode: 'tel', autoComplete: 'tel' },
  url: { type: 'url', inputMode: 'url', autoComplete: 'url' },
  password: { type: 'password', inputMode: undefined, autoComplete: 'current-password' },
} as const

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
  /** A `file` field reports an upload in progress, so the form can wait for it. */
  onBusyChange?: (busy: boolean) => void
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
  onBusyChange,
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
        required={field.required}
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
        placeholder={field.placeholder ?? kitMessages().form.choose}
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
        placeholder={field.placeholder ?? kitMessages().form.choose}
        disabled={disabled}
        size={size}
        className={s.field.control}
      />
    )
  }

  if (type === 'boolean') {
    return (
      <Switch
        {...a11y}
        checked={Boolean(value)}
        onCheckedChange={(checked) => {
          onChange(checked)
          onBlur()
        }}
        disabled={disabled}
      />
    )
  }

  if (type === 'radio') {
    return (
      <RadioGroup
        {...a11y}
        items={(field.options ?? []).map((o) => ({ label: o.label, value: o.value, disabled: o.disabled }))}
        value={(value as string | undefined) ?? ''}
        onValueChange={(v) => {
          onChange(v)
          onBlur()
        }}
        disabled={disabled}
        aria-invalid={invalid || undefined}
      />
    )
  }

  if (type === 'time') {
    return (
      <TimePicker
        value={timeToDate(value)}
        onChange={(date) => onChange(dateToTime(date))}
        onConfirm={onBlur}
        placeholder={field.placeholder ?? kitMessages().form.chooseTime}
        disabled={disabled}
        className={s.timeTrigger}
      />
    )
  }

  if (type === 'email' || type === 'tel' || type === 'url' || type === 'password') {
    const kind = TEXT_KINDS[type]
    return (
      <InputText
        {...a11y}
        type={kind.type}
        // A phone number, an address and a link read left to right in every language.
        dir={type === 'password' ? undefined : 'ltr'}
        inputMode={kind.inputMode}
        autoComplete={kind.autoComplete}
        revealable={type === 'password'}
        spellCheck={false}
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

  if (type === 'file') {
    return (
      <FileField
        upload={field.upload}
        value={value}
        onChange={(v) => {
          onChange(v)
          onBlur()
        }}
        disabled={disabled}
        id={id}
        describedBy={describedBy}
        onBusyChange={onBusyChange}
      />
    )
  }

  if (type === 'rich-text') {
    // Uploads stay off: a rich text field takes a picture only where the requirement asks (web.md).
    return (
      <div id={id} aria-describedby={describedBy} onBlur={onBlur} className={s.field.control}>
        <RichTextEditor
          value={(value as string) ?? ''}
          onChange={(markdown) => onChange(markdown)}
          readOnly={disabled}
          placeholder={field.placeholder}
        />
      </div>
    )
  }

  if (type === 'currency') {
    const currency = field.currency ?? 'EUR'
    return (
      <Flex align="center" gap="2" className={s.field.control}>
        <Text role="body" color="muted" aria-hidden>
          {currencySymbol(currency, locale)}
        </Text>
        <InputNumber
          {...a11y}
          value={(value as number | null) ?? null}
          onValueChange={(v) => onChange(v)}
          min={field.min}
          max={field.max}
          float={currencyDigits(currency) > 0}
          precision={currencyDigits(currency)}
          placeholder={field.placeholder}
          disabled={disabled}
          invalid={invalid}
          size={size}
          className="flex-1"
        />
      </Flex>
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
