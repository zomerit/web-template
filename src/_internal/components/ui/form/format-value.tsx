import type { ReactNode } from 'react'
import type { Field } from './types'

/** Whether a value should render as the "empty" placeholder in read-only mode. */
export function isEmpty(value: unknown): boolean {
  return value == null || value === '' || (Array.isArray(value) && value.length === 0)
}

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value)
}

/**
 * Default read-only formatter, used by ObjectViewer and Form's readOnly mode
 * when a field has no `format`. Resolves select values to their option labels
 * and renders dates / arrays sensibly.
 */
export function formatValue<T>(field: Field<T>, value: unknown): ReactNode {
  const type = field.type ?? 'text'

  if (type === 'select') {
    return field.options?.find((o) => o.value === value)?.label ?? String(value ?? '')
  }

  if (type === 'multi-select') {
    const values = Array.isArray(value) ? (value as string[]) : value == null || value === '' ? [] : [String(value)]
    return values.map((v) => field.options?.find((o) => o.value === v)?.label ?? v).join(', ')
  }

  if ((type === 'date' || type === 'datetime') && value instanceof Date) {
    return type === 'datetime' ? value.toLocaleString() : value.toLocaleDateString()
  }

  if (type === 'color') {
    const color = String(value ?? '').toUpperCase()
    return (
      <span className="flex items-center gap-2">
        <span className="h-6 w-6 shrink-0 rounded-full border border-black/10" style={{ backgroundColor: color }} />
        <span>{color}</span>
      </span>
    )
  }

  return String(value ?? '')
}
