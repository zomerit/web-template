import { kitMessages, locale, markdownToText } from '@internal/lib'
import type { ReactNode } from 'react'
import { formatCurrency } from './field-checks'
import type { Field, FileFieldValue } from './types'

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

  if (type === 'boolean') {
    return value ? kitMessages().form.yes : kitMessages().form.no
  }

  if (type === 'select' || type === 'radio') {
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

  if (type === 'password') return value ? '••••••••' : ''

  if (type === 'list') {
    const rows = Array.isArray(value) ? (value as Record<string, unknown>[]) : []
    const subFields = (field.fields ?? []).filter((sub) => sub.type !== 'list')
    return (
      <ol className="flex flex-col gap-1">
        {rows.map((row, i) => (
          <li key={i} className="flex flex-wrap gap-x-3">
            {subFields.map((sub) => (
              <span key={sub.key}>{sub.format ? sub.format(row[sub.key], row) : formatValue(sub, row[sub.key])}</span>
            ))}
          </li>
        ))}
      </ol>
    )
  }

  if (type === 'email' && typeof value === 'string' && value) {
    return <a href={`mailto:${value}`}>{value}</a>
  }

  if (type === 'tel' && typeof value === 'string' && value) {
    return <a href={`tel:${value.replace(/[^+\d]/g, '')}`}>{value}</a>
  }

  if (type === 'url' && typeof value === 'string' && /^https?:\/\//i.test(value)) {
    return (
      <a href={value} target="_blank" rel="noreferrer noopener">
        {value}
      </a>
    )
  }

  if (type === 'file') {
    const files = (Array.isArray(value) ? value : value ? [value] : []) as FileFieldValue[]
    return files.map((file) => file.name).join(', ')
  }

  if (type === 'rich-text') return markdownToText(String(value ?? ''))

  if (type === 'currency' && typeof value === 'number') {
    return formatCurrency(value, field.currency ?? 'EUR', locale)
  }

  return String(value ?? '')
}
