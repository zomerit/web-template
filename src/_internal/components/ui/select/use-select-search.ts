import { useState } from 'react'
import { isSelectOption, type SelectItem } from './types'

export function useSelectSearch(items: SelectItem[]) {
  const [query, setQuery] = useState('')

  const normalized = query.trim().toLowerCase()
  const filtered = normalized
    ? items.filter((item) => {
        if (!isSelectOption(item)) return false
        const haystack = `${item.label} ${item.keywords ?? ''}`.toLowerCase()
        return haystack.includes(normalized)
      })
    : items

  return { query, setQuery, filtered }
}
