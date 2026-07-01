import { FilterControl } from './FilterControl'
import type { FilterField, FilterValue, FilterValues } from '../types'

const s = {
  root: 'flex flex-wrap items-center gap-2',
}

export type FilterBarProps = {
  fields: FilterField[]
  values: FilterValues
  onChange: (key: string, value: FilterValue | undefined) => void
}

export function FilterBar({ fields, values, onChange }: FilterBarProps) {
  return (
    <div className={s.root}>
      {fields.map((field) => (
        <FilterControl
          key={field.key}
          field={field}
          value={values[field.key]}
          onChange={(v) => onChange(field.key, v)}
        />
      ))}
    </div>
  )
}
