import { useId } from 'react'
import { Markdown } from '../Markdown'
import { formatValue, isEmpty } from './format-value'
import { groupFields } from './group-fields'
import type { Field, ObjectViewerProps } from './types'
import { s } from './form-styles'

function isHidden<T>(field: Field<T>, value: T): boolean {
  return typeof field.hidden === 'function' ? field.hidden(value) : Boolean(field.hidden)
}

/**
 * Read-only dual of `Form` — renders the same `Field<T>` schema as
 * label → formatted-value pairs. Shares `format` with the form and table so a
 * value is displayed identically wherever it appears.
 */
export function ObjectViewer<T extends Record<string, unknown>>({
  fields,
  value,
  columns = 1,
  sectionVariant = 'divided',
  className,
}: ObjectViewerProps<T>) {
  const sectionId = useId()
  const visible = fields.filter((f) => !isHidden(f, value))

  const renderField = (field: Field<T>) => {
    const v = value[field.key]
    return (
      <div key={field.key} className={s.cell(field.span ?? 1, columns)}>
        <div className={s.field.wrap}>
          <span className={s.view.label}>{field.label}</span>
          {isEmpty(v) ? (
            <span className={s.view.empty}>—</span>
          ) : (
            <span className={s.view.value}>
              {field.format ? field.format(v as T[keyof T], value) : formatValue(field, v)}
            </span>
          )}
          {field.comment && <Markdown content={field.comment} className={s.field.comment} />}
        </div>
      </div>
    )
  }

  const groups = groupFields(visible)
  const grouped = groups.length > 1 || Boolean(groups[0]?.section)

  return (
    <div className={className ?? s.root}>
      {grouped ? (
        <div className={s.sections(sectionVariant)}>
          {groups.map((group, i) => {
            const titleId = `${sectionId}-section-${i}`
            return (
              <div
                key={group.section ?? `_${i}`}
                role={group.section ? 'group' : undefined}
                aria-labelledby={group.section ? titleId : undefined}
                className={s.section.wrap(sectionVariant, i === 0)}
              >
                {group.section && (
                  <span id={titleId} className={s.section.title(sectionVariant)}>
                    {group.section}
                  </span>
                )}
                <div className={s.grid(columns)}>{group.fields.map(renderField)}</div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className={s.grid(columns)}>{visible.map(renderField)}</div>
      )}
    </div>
  )
}
