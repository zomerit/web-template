import { useEffect, useRef, useState, type UIEvent } from 'react'
import { isSelectOption, type SelectItem } from './types'

/** How long typing must pause before `onSearch` is called. */
export const SELECT_SEARCH_DEBOUNCE_MS = 250

export type UseSelectSearchOptions = {
  /** Set → items are the app's answer, never filtered here; the query is sent here, debounced. */
  onSearch?: (text: string) => void
  onLoadMore?: () => void
}

export function useSelectSearch(items: SelectItem[], { onSearch, onLoadMore }: UseSelectSearchOptions = {}) {
  const [query, setQuery] = useState('')
  const remote = onSearch !== undefined

  // The callbacks may be fresh closures every render; the timer always calls the latest one.
  const onSearchRef = useRef(onSearch)
  const onLoadMoreRef = useRef(onLoadMore)
  useEffect(() => {
    onSearchRef.current = onSearch
    onLoadMoreRef.current = onLoadMore
  })

  // The last text sent, so a reopen or a re-render never asks twice for the same thing.
  const sent = useRef('')
  useEffect(() => {
    if (!remote || query === sent.current) return
    const timer = setTimeout(() => {
      sent.current = query
      onSearchRef.current?.(query)
    }, SELECT_SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [query, remote])

  const normalized = query.trim().toLowerCase()
  const filtered =
    normalized && !remote
      ? items.filter((item) => {
          if (!isSelectOption(item)) return false
          const haystack = `${item.label} ${item.keywords ?? ''}`.toLowerCase()
          return haystack.includes(normalized)
        })
      : items

  // Ask for more once per list length, when the list is scrolled to (near) its end.
  const askedAt = useRef(-1)
  function onListScroll(event: UIEvent<HTMLElement>) {
    if (!onLoadMoreRef.current) return
    const el = event.currentTarget
    if (el.scrollTop + el.clientHeight < el.scrollHeight - 24) return
    if (askedAt.current === items.length) return
    askedAt.current = items.length
    onLoadMoreRef.current()
  }

  return { query, setQuery, filtered, remote, onListScroll }
}
