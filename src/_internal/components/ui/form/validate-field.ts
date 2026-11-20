import { kitMessages } from '@internal/lib'
import { formatError } from './field-checks'
import { isEmpty, isHexColor } from './format-value'
import type { Field } from './types'

/** Required, built-in format and per-field checks for one field. Returns an error or ''. */
export function validateField<T>(field: Field<T>, draft: T): string {
  const value = draft[field.key]
  if (field.type === 'list') return validateList(field, value).message
  // A yes/no that must be yes (accepting terms) is `required` too.
  const empty = field.type === 'boolean' ? value !== true : isEmpty(value)
  if (field.required && empty) return kitMessages().form.required(field.label)
  if (field.type === 'color' && !isEmpty(value) && !isHexColor(value)) return kitMessages().form.hexColor
  const format = formatError(field.type, value)
  if (format) return format
  return field.validate?.(value, draft) ?? ''
}

export type ListErrors = {
  /** The field's own error: too few or too many rows, or the first row that fails. */
  message: string
  /** `"<row index>.<field key>"` → that cell's error. */
  rows: Record<string, string>
}

/** A `list` field: its bounds, then each row's fields as if each row were a form. */
export function validateList<T>(field: Field<T>, value: unknown): ListErrors {
  const rows = Array.isArray(value) ? (value as Record<string, unknown>[]) : []
  const cells: Record<string, string> = {}
  let first = ''
  rows.forEach((row, index) => {
    for (const sub of field.fields ?? []) {
      if (sub.type === 'list') continue
      const hidden = typeof sub.hidden === 'function' ? sub.hidden(row) : Boolean(sub.hidden)
      if (hidden) continue
      const error = validateField(sub, row)
      if (!error) continue
      cells[`${index}.${sub.key}`] = error
      if (!first) first = `${kitMessages().form.row(index + 1)}: ${error}`
    }
  })
  const min = field.min ?? (field.required ? 1 : 0)
  if (rows.length < min) return { message: kitMessages().form.tooFewRows(min), rows: cells }
  if (field.max !== undefined && rows.length > field.max) {
    return { message: kitMessages().form.tooManyRows(field.max), rows: cells }
  }
  return { message: first, rows: cells }
}
