import { useState } from 'react'
import type { Column, RowSelectionMode, SortState } from './types'

export type UseDataTableArgs<Row> = {
  columns: Column<Row>[]
  data: Row[]
  rowKey: (row: Row) => string
  defaultSort?: SortState
  sort?: SortState | null
  onSortChange?: (sort: SortState | null) => void
  /** Server mode when set: `data` is the page on screen, taken as given. */
  total?: number
  /** 0-based, controlled when set. */
  page?: number
  onPageChange?: (page: number) => void
  onPageSizeChange?: (pageSize: number) => void
  pageSize?: number
  pageSizeOptions?: number[]
  paginate?: boolean
  overflow?: 'wrap' | 'ellipsis'
  selectionMode?: RowSelectionMode
  selectedKeys?: string[]
  onSelectionChange?: (keys: string[]) => void
  settingsKey?: string
}

type PersistedSettings = {
  order?: string[]
  visibility?: Record<string, boolean>
  overflow?: 'wrap' | 'ellipsis'
}

function loadSettings(key?: string): PersistedSettings | null {
  if (!key) return null
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function saveSettings(key: string | undefined, settings: PersistedSettings) {
  if (!key) return
  try {
    localStorage.setItem(key, JSON.stringify(settings))
  } catch {
    /* ignore */
  }
}

// A saved order may predate the current column set — keep only known keys, and put each
// column added since right after the one it follows in `columns`, so a new column is never
// silently hidden and lands where the app placed it.
function mergeOrder<Row>(savedOrder: string[], columns: Column<Row>[]): string[] {
  const known = new Set<string>(columns.map((c) => c.key))
  const order = savedOrder.filter((key) => known.has(key))
  columns.forEach((c, i) => {
    if (order.includes(c.key)) return
    const after = i > 0 ? order.indexOf(columns[i - 1].key) : -1
    order.splice(after + 1, 0, c.key)
  })
  return order
}

function defaultVisibility<Row>(columns: Column<Row>[]): Record<string, boolean> {
  const v: Record<string, boolean> = {}
  for (const c of columns) v[c.key] = c.defaultVisible ?? true
  return v
}

function compareValues(a: string | number, b: string | number): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a).localeCompare(String(b))
}

function cellSortValue<Row>(row: Row, column: Column<Row>): string | number {
  if (column.sortValue) return column.sortValue(row)
  const raw = row[column.key] as unknown
  if (raw instanceof Date) return raw.getTime()
  if (typeof raw === 'number') return raw
  return String(raw ?? '')
}

export function useDataTable<Row>({
  columns,
  data,
  rowKey,
  defaultSort,
  sort: sortProp,
  onSortChange,
  total,
  page: pageProp,
  onPageChange,
  onPageSizeChange,
  pageSize: pageSizeProp = 50,
  pageSizeOptions = [25, 50, 100],
  paginate = true,
  overflow: overflowProp = 'ellipsis',
  selectionMode = 'none',
  selectedKeys,
  onSelectionChange,
  settingsKey,
}: UseDataTableArgs<Row>) {
  // Read once on mount — it seeds state below, and parsing storage on every render is wasted work.
  const [persisted] = useState(() => loadSettings(settingsKey))

  const server = total !== undefined
  const [internalSort, setInternalSort] = useState<SortState | undefined>(defaultSort)
  const sort = sortProp !== undefined ? (sortProp ?? undefined) : internalSort
  // Internally 1-based; the `page` prop and `onPageChange` are 0-based, as the list contract is.
  const [internalPage, setInternalPage] = useState(1)
  const page = pageProp !== undefined ? pageProp + 1 : internalPage
  const [pageSize, setPageSizeState] = useState(pageSizeProp)

  function setPage(next: number) {
    if (pageProp === undefined) setInternalPage(next)
    if (next !== page) onPageChange?.(next - 1)
  }

  const [columnOrder, setColumnOrderState] = useState<string[]>(
    persisted?.order ? mergeOrder(persisted.order, columns) : columns.map((c) => c.key)
  )
  // Like the order: a column added since the settings were saved keeps its own `defaultVisible`.
  const [visibility, setVisibilityState] = useState<Record<string, boolean>>(() => ({
    ...defaultVisibility(columns),
    ...persisted?.visibility,
  }))
  const [overflow, setOverflowState] = useState<'wrap' | 'ellipsis'>(persisted?.overflow ?? overflowProp)

  const [internalSelected, setInternalSelected] = useState<string[]>([])
  const selected = selectedKeys !== undefined ? selectedKeys : internalSelected

  function persist(next: Partial<PersistedSettings>) {
    saveSettings(settingsKey, {
      order: next.order ?? mergeOrder(columnOrder, columns),
      visibility: next.visibility ?? visibility,
      overflow: next.overflow ?? overflow,
    })
  }

  function setColumnOrder(order: string[]) {
    setColumnOrderState(order)
    persist({ order })
  }

  function setVisible(key: string, visible: boolean) {
    const next = { ...visibility, [key]: visible }
    const visibleCount = Object.values(next).filter(Boolean).length
    if (visibleCount === 0) return
    setVisibilityState(next)
    persist({ visibility: next })
  }

  function setOverflow(next: 'wrap' | 'ellipsis') {
    setOverflowState(next)
    persist({ overflow: next })
  }

  function toggleSort(key: string) {
    let next: SortState | undefined
    if (!sort || sort.key !== key) next = { key, dir: 'asc' }
    else if (sort.dir === 'asc') next = { key, dir: 'desc' }
    if (sortProp === undefined) setInternalSort(next)
    onSortChange?.(next ?? null)
    setPage(1)
  }

  // Columns can change after mount (built from data that loads later, or a filter): keep the
  // user's order and append the new ones, as for persisted settings.
  const order = mergeOrder(columnOrder, columns)
  const columnByKey = new Map<string, Column<Row>>(columns.map((c) => [c.key, c]))
  const visibleColumns = order
    .map((key) => columnByKey.get(key))
    .filter((c): c is Column<Row> => !!c && visibility[c.key] !== false)

  // Server mode never guesses: the server sorted, filtered and paged `data` already.
  const sorted =
    !server && sort
      ? [...data].sort((a, b) => {
          const column = columnByKey.get(sort.key)
          if (!column) return 0
          const cmp = compareValues(cellSortValue(a, column), cellSortValue(b, column))
          return sort.dir === 'asc' ? cmp : -cmp
        })
      : data

  const rowCount = total ?? sorted.length
  const totalPages = paginate ? Math.max(1, Math.ceil(rowCount / pageSize)) : 1
  const currentPage = Math.min(page, totalPages)
  const pageRows = paginate && !server ? sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize) : sorted

  function emitSelection(next: string[]) {
    if (selectedKeys === undefined) setInternalSelected(next)
    onSelectionChange?.(next)
  }

  function toggleRow(key: string) {
    if (selectionMode === 'single') {
      emitSelection(selected.includes(key) ? [] : [key])
      return
    }
    emitSelection(selected.includes(key) ? selected.filter((k) => k !== key) : [...selected, key])
  }

  const pageKeys = pageRows.map(rowKey)
  const allSelected = pageKeys.length > 0 && pageKeys.every((k) => selected.includes(k))
  const someSelected = !allSelected && pageKeys.some((k) => selected.includes(k))

  function toggleAll() {
    if (allSelected) {
      emitSelection(selected.filter((k) => !pageKeys.includes(k)))
    } else {
      emitSelection([...new Set([...selected, ...pageKeys])])
    }
  }

  function setPageClamped(next: number) {
    setPage(Math.min(Math.max(1, next), totalPages))
  }

  function setPageSize(size: number) {
    setPageSizeState(size)
    onPageSizeChange?.(size)
    setPage(1)
  }

  return {
    visibleColumns,
    pageRows,
    sort,
    toggleSort,
    page: currentPage,
    totalPages,
    setPage: setPageClamped,
    pageSize,
    setPageSize,
    server,
    rowCount,
    pageSizeOptions,
    selected,
    toggleRow,
    toggleAll,
    allSelected,
    someSelected,
    columnOrder: order,
    setColumnOrder,
    visibility,
    setVisible,
    overflow,
    setOverflow,
  }
}
