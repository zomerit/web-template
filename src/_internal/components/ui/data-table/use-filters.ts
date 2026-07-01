import { useState } from 'react'
import type { FilterValue, FilterValues } from './types'

export type UseFiltersArgs = {
  filterValues?: FilterValues
  onFiltersChange?: (values: FilterValues) => void
}

export function useFilters({ filterValues, onFiltersChange }: UseFiltersArgs) {
  const [internalValues, setInternalValues] = useState<FilterValues>({})
  const values = filterValues !== undefined ? filterValues : internalValues

  function emit(next: FilterValues) {
    if (filterValues === undefined) setInternalValues(next)
    onFiltersChange?.(next)
  }

  function setValue(key: string, value: FilterValue) {
    emit({ ...values, [key]: value })
  }

  function clearValue(key: string) {
    const next = { ...values }
    delete next[key]
    emit(next)
  }

  return { values, setValue, clearValue }
}
