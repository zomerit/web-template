import { cn } from '@internal/lib'
import { FilterControl } from './FilterControl'
import type { FilterField, FilterValue, FilterValues } from '../types'

const s = {
  // Phones keep one row and swipe sideways; the 2px padding (netted out by the margin) keeps the
  // controls' focus ring inside the scroller's clip. Wider screens wrap.
  root: 'flex items-center gap-2 no-scrollbar max-md:flex-nowrap max-md:overflow-x-auto max-md:overscroll-x-contain max-md:-m-0.5 max-md:p-0.5 max-md:*:shrink-0 md:flex-wrap',
}

export type FilterBarProps = {
  fields: FilterField[]
  values: FilterValues
  onChange: (key: string, value: FilterValue | undefined) => void
  className?: string
}

export function FilterBar({ fields, values, onChange, className }: FilterBarProps) {
  return (
    <div className={cn(s.root, className)}>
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
