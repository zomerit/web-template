import type { Field } from './types'

export type FieldGroup<T> = { section?: string; fields: Field<T>[] }

/**
 * Split a field schema into consecutive runs sharing the same `section`.
 *
 * Order is preserved exactly as authored — the schema stays the single source
 * of truth for sequence, and a group is simply a run within it. A schema with
 * no `section` anywhere yields one untitled group, which `Form` /
 * `ObjectViewer` render as a plain grid (no heading, no extra spacing).
 */
export function groupFields<T>(fields: Field<T>[]): FieldGroup<T>[] {
  const groups: FieldGroup<T>[] = []
  for (const field of fields) {
    const last = groups[groups.length - 1]
    if (last && last.section === field.section) last.fields.push(field)
    else groups.push({ section: field.section, fields: [field] })
  }
  return groups
}
