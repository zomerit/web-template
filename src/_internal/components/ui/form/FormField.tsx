import { useId } from 'react'
import { Markdown } from '../Markdown'
import { FieldInput } from './FieldInput'
import { formatValue, isEmpty } from './format-value'
import type { Field, FieldSize } from './types'
import { s } from './form-styles'

type FormFieldProps<T> = {
  field: Field<T>
  draft: T
  value: unknown
  error?: string
  readOnly: boolean
  size: FieldSize
  onChange: (value: unknown) => void
  onBlur: () => void
}

/** One labelled field: label → editor (or read-only value) → comment / error. */
export function FormField<T>({ field, draft, value, error, readOnly, size, onChange, onBlur }: FormFieldProps<T>) {
  const disabled = typeof field.disabled === 'function' ? field.disabled(draft) : Boolean(field.disabled)
  const isReadOnly = readOnly || field.readOnly
  // Ties the label and the error / comment to the editor (WCAG 1.3.1, 3.3.1) — in every layout.
  const id = useId()
  const hintId = `${id}-hint`
  const showComment = !error && Boolean(field.comment) && !isReadOnly
  const describedBy = error || showComment ? hintId : undefined

  return (
    <div className={s.field.wrap}>
      {field.label && (
        <div className={s.field.labelRow}>
          {isReadOnly ? (
            <span className={s.view.fieldLabel}>{field.label}</span>
          ) : (
            <label htmlFor={id} className={s.field.label}>
              {field.label}
            </label>
          )}
          {field.required && !isReadOnly && <span className={s.field.required}>*</span>}
        </div>
      )}

      {isReadOnly ? (
        isEmpty(value) ? (
          <span className={s.view.empty}>—</span>
        ) : (
          <span className={s.view.fieldValue}>
            {field.format ? field.format(value as T[keyof T], draft) : formatValue(field, value)}
          </span>
        )
      ) : (
        <FieldInput
          field={field}
          draft={draft}
          value={value}
          invalid={Boolean(error)}
          disabled={disabled}
          size={size}
          id={id}
          describedBy={describedBy}
          onChange={onChange}
          onBlur={onBlur}
        />
      )}

      {error ? (
        <span id={hintId} className={s.field.error}>
          {error}
        </span>
      ) : showComment ? (
        <div id={hintId}>
          <Markdown content={field.comment!} className={s.field.comment} />
        </div>
      ) : null}
    </div>
  )
}
