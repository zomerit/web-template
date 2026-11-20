import type { ReactNode } from 'react'

export type ColumnType = 'text' | 'number' | 'date' | 'badge' | 'custom'

export type Column<Row> = {
  /** Stable identity + default accessor key into Row. */
  key: keyof Row & string
  /** Header label. */
  label: string
  /** Drives default alignment + default sort comparator. Default 'text'. */
  type?: ColumnType
  /** Show the hover/active sort arrow and enable click-to-sort. Default false. */
  sortable?: boolean
  /** Rendered in the header instead of `label` when present. */
  header?: () => ReactNode
  /** Cell renderer. Defaults to a type-aware formatter of `row[key]`. */
  cell?: (row: Row) => ReactNode
  /** Custom sort value when the raw cell value isn't comparable. */
  sortValue?: (row: Row) => string | number
  /** Hidden until the user enables it in the settings popover. Default true. */
  defaultVisible?: boolean
  /** Per-column overflow behaviour; overrides the table default. */
  overflow?: 'wrap' | 'ellipsis'
  /** Fixed/clamp width, e.g. '260px'. */
  width?: string
  /**
   * Cap on how wide the column may grow, e.g. '320px'. Defaults to the table's
   * `maxColumnWidth` (500px) so one long-text cell can't stretch a column
   * forever. Pass 'none' to let this column size to its content.
   */
  maxWidth?: string
  /** Right/left/center; defaults from `type` (number → right). */
  align?: 'left' | 'center' | 'right'
}

export type RowSelectionMode = 'none' | 'single' | 'multi'

export type FilterType =
  | 'text'
  | 'select'
  | 'multi-select'
  | 'number'
  | 'number-range'
  | 'date'
  | 'date-time'
  | 'date-range'
  | 'date-time-range'
  | 'week'

export type FilterField = {
  /** Key in the emitted FilterValues object. */
  key: string
  /** Shown as the control's placeholder while empty. */
  label: string
  type: FilterType
  /** For 'select' / 'multi-select'. */
  options?: { label: string; value: string }[]
  /** Week starts on this day (0 = Sun, 1 = Mon). Default 1. */
  weekStartsOn?: 0 | 1
  /** The filter must always hold a value, so its date controls get no clear (×) button. */
  required?: boolean
}

export type NumberRange = { min?: number; max?: number }
export type DateRangeValue = { from?: number; to?: number }

export type FilterValue = string | string[] | number | NumberRange | DateRangeValue

/** Value shape per type, keyed by FilterField.key. Absent key = unset. */
export type FilterValues = Record<string, FilterValue>

export type SortState = { key: string; dir: 'asc' | 'desc' }

export type DataTableProps<Row> = {
  columns: Column<Row>[]
  data: Row[]
  /** Stable row identity. Required when selection is enabled. */
  rowKey: (row: Row) => string

  /**
   * Declarative filter fields, rendered at the LEFT of the control bar. With neither
   * `filterValues` nor `onFiltersChange`, the table filters `data` itself, matching each field
   * against `row[field.key]`; with either, the app filters `data` and the table only renders it.
   */
  filters?: FilterField[]
  onFiltersChange?: (values: FilterValues) => void
  /** Controlled filter values; omit for uncontrolled (table-owned) state. */
  filterValues?: FilterValues

  // ── sorting (uncontrolled by default) ──
  defaultSort?: SortState
  /** Controlled sort; `null` is unsorted. Pair with `onSortChange`. */
  sort?: SortState | null
  onSortChange?: (sort: SortState | null) => void

  // ── server mode (RFC 0151 §4.2) ──
  /**
   * Rows matching on the server. Set → server mode: `data` is the current page as given, and the
   * table sorts, filters and slices nothing — it asks through `onSortChange`, `onFiltersChange`,
   * `onPageChange` and `onPageSizeChange`. `useServerTable` holds that state for you.
   */
  total?: number
  /** The page on screen, 0-based. Controlled when set. */
  page?: number
  onPageChange?: (page: number) => void
  onPageSizeChange?: (pageSize: number) => void

  // ── pagination ──
  pageSize?: number
  pageSizeOptions?: number[]
  paginate?: boolean

  // ── column overflow default ──
  overflow?: 'wrap' | 'ellipsis'
  /**
   * Default cap on column width; per-column `maxWidth` overrides it.
   * Default '500px'. Pass 'none' to let every column size to its content.
   */
  maxColumnWidth?: string

  // ── selection ──
  selectionMode?: RowSelectionMode
  selectedKeys?: string[]
  onSelectionChange?: (keys: string[]) => void
  onRowClick?: (row: Row) => void

  // ── drag-and-drop row reordering (best unsorted and unpaginated, where what you drag is what you see) ──
  reorder?: boolean
  /** The whole `data` array, with the dragged row moved to where it was dropped. */
  onReorder?: (rows: Row[]) => void

  // ── persistence of column config (optional) ──
  settingsKey?: string

  loading?: boolean
  emptyMessage?: ReactNode
  /**
   * A summary row pinned below the body (a total, an average), keyed by column key. It follows
   * the columns' order and visibility, never sorts with the rows, and is hidden while the table
   * is loading or empty. Columns with no entry render an empty cell.
   */
  footer?: Partial<Record<keyof Row & string, ReactNode>>
  className?: string
}
