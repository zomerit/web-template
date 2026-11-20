import { useEffect, useRef, useState } from 'react'
import type { FilterValues, SortState } from '../components/ui/data-table/types'
import { errorMessage } from './error-message'

/**
 * RFC 0151 §4.2 — a `DataTable` over a list endpoint, in one function. The hook holds the page,
 * page size, sort and filters, asks the server for one page at a time, and returns the props to
 * spread on the table:
 *
 * ```tsx
 * const table = useServerTable<Invoice>(
 *   ({ limit, offset, sort, filters, signal }) => apiListInvoices({ query: { limit, offset, sort, ...filters }, signal }),
 *   { pageSize: 50, defaultSort: { key: 'createdAt', dir: 'desc' } }
 * )
 * <DataTable columns={COLUMNS} rowKey={(r) => r.id} filters={FILTERS} {...table.tableProps} />
 * ```
 *
 * A filter or sort change goes back to the first page. Filter typing waits `debounceMs` before it
 * asks. A request that a newer one replaced is aborted, and its answer, if it still comes, is dropped.
 */

export type ServerPage<Row> = { items: Row[]; total: number }

export type FetchPageArgs = {
  limit: number
  offset: number
  /** The list contract's sort: `field` or `-field`, or `undefined` for the endpoint's default. */
  sort: string | undefined
  sortState: SortState | null
  filters: FilterValues
  signal: AbortSignal
}

/** Either the page itself, or the generated client's `{ data, error }`. */
export type FetchPageResult<Row> = ServerPage<Row> | { data?: ServerPage<Row> | null; error?: unknown }

export type UseServerTableOptions = {
  pageSize?: number
  defaultSort?: SortState | null
  /** Wait after the last filter change before asking. Default 300 ms. */
  debounceMs?: number
  /** Filter values to start from. */
  defaultFilters?: FilterValues
}

/** `{ key: 'createdAt', dir: 'desc' }` → `'-createdAt'`. */
export function sortParam(sort: SortState | null | undefined): string | undefined {
  if (!sort) return undefined
  return sort.dir === 'desc' ? `-${sort.key}` : sort.key
}

function pageOf<Row>(result: FetchPageResult<Row>): ServerPage<Row> {
  if ('items' in result && Array.isArray(result.items)) return result as ServerPage<Row>
  const wrapped = result as { data?: ServerPage<Row> | null; error?: unknown }
  if (wrapped.error) throw wrapped.error
  if (!wrapped.data || !Array.isArray(wrapped.data.items)) throw new Error('The list endpoint answered without items')
  return wrapped.data
}

type Settled<Row> = { key: string; items: Row[]; total: number; error: string | null }

export function useServerTable<Row>(
  fetchPage: (args: FetchPageArgs) => Promise<FetchPageResult<Row>>,
  options: UseServerTableOptions = {}
) {
  const { debounceMs = 300 } = options
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(options.pageSize ?? 50)
  const [sort, setSort] = useState<SortState | null>(options.defaultSort ?? null)
  const [filters, setFilters] = useState<FilterValues>(options.defaultFilters ?? {})
  const [askedFilters, setAskedFilters] = useState<FilterValues>(filters)
  const [refreshes, setRefreshes] = useState(0)
  // The last page that arrived. `items` stay on screen while the next page loads.
  const [settled, setSettled] = useState<Settled<Row>>({ key: '', items: [], total: 0, error: null })

  // The fetcher may be a fresh closure every render; the request always calls the latest one.
  const fetchRef = useRef(fetchPage)
  useEffect(() => {
    fetchRef.current = fetchPage
  })

  // Typing in a filter waits, then asks once.
  useEffect(() => {
    if (filters === askedFilters) return
    const timer = setTimeout(() => setAskedFilters(filters), debounceMs)
    return () => clearTimeout(timer)
  }, [filters, askedFilters, debounceMs])

  const requestKey = JSON.stringify([page, pageSize, sortParam(sort), askedFilters, refreshes])

  useEffect(() => {
    const controller = new AbortController()
    const args: FetchPageArgs = {
      limit: pageSize,
      offset: page * pageSize,
      sort: sortParam(sort),
      sortState: sort,
      filters: askedFilters,
      signal: controller.signal,
    }
    fetchRef
      .current(args)
      .then((result) => {
        if (controller.signal.aborted) return
        const { items, total } = pageOf(result)
        setSettled({ key: requestKey, items, total, error: null })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setSettled((last) => ({ ...last, key: requestKey, error: errorMessage(error, 'Could not load this list') }))
      })
    return () => controller.abort()
    // `requestKey` names every input above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey])

  const loading = settled.key !== requestKey

  function onFiltersChange(next: FilterValues) {
    setFilters(next)
    setPage(0)
  }

  function onSortChange(next: SortState | null) {
    setSort(next)
    setPage(0)
  }

  function onPageSizeChange(next: number) {
    setPageSize(next)
    setPage(0)
  }

  return {
    tableProps: {
      data: settled.items,
      total: settled.total,
      page,
      onPageChange: setPage,
      pageSize,
      onPageSizeChange,
      sort,
      onSortChange,
      filterValues: filters,
      onFiltersChange,
      loading: loading && settled.key === '',
    },
    /** True while any page is on its way — the first one, or the next while the last stays on screen. */
    loading,
    error: settled.key === requestKey ? settled.error : null,
    /** Ask for the page on screen again (after a create, an edit or a delete). */
    refresh: () => setRefreshes((n) => n + 1),
  }
}
