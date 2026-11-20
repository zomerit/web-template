import { Checkbox } from '../Checkbox'
import { Icon } from '../Icon'
import { applyFilters } from './apply-filters'
import { DataTableControlBar } from './DataTableControlBar'
import { type Column, type DataTableProps, type SortState } from './types'
import { useDataTable } from './use-data-table'
import { useFilters } from './use-filters'
import { cn, formatRelativeDate, useWindowedRows, WINDOW_THRESHOLD, kitMessages } from '@internal/lib'
import type { KeyboardEvent, ReactNode } from 'react'
import { ArrowDownward, ArrowUpward, DragIndicator, UnfoldMore } from '@internal/ui/icons'
import type { DragEndEvent } from '@dnd-kit/core'
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
const s = {
  table: 'w-full border-collapse',
  thead: 'border-b border-border-strong',
  th: (active: boolean, align: string) =>
    cn(
      'py-2.5 px-4 text-sm font-semibold text-foreground select-none whitespace-nowrap',
      align === 'right' ? 'text-end' : align === 'center' ? 'text-center' : 'text-start',
      active && 'text-foreground'
    ),
  thSortable: 'cursor-pointer group',
  thInner: (align: string) =>
    cn('flex items-center gap-1', align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : ''),
  sortIcon: (active: boolean) =>
    cn(
      'transition-opacity',
      // eslint-disable-next-line kit/no-hover-only-reveal -- a sort hint inside the header button, not a control of its own
      active ? 'opacity-100' : 'opacity-0 group-hover:opacity-40 group-focus-visible:opacity-40'
    ),
  sortButton: (align: string) =>
    cn(
      'group inline-flex items-center gap-1 pointer-coarse:min-h-11 font-semibold cursor-pointer rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring',
      align === 'right' ? 'flex-row-reverse' : ''
    ),
  tr: (selected: boolean, dragging: boolean, interactive: boolean) =>
    cn(
      'border-b border-border last:border-0 hover:bg-muted/50 transition-colors',
      interactive &&
        'cursor-pointer outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
      selected && 'bg-primary-subtle hover:bg-primary-subtle',
      dragging && 'opacity-60 relative z-raised bg-surface'
    ),
  td: (align: string, overflow: string) =>
    cn(
      'py-3 px-4 text-sm text-foreground',
      align === 'right' && 'text-end',
      align === 'center' && 'text-center',
      overflow === 'ellipsis' ? 'truncate' : 'whitespace-normal break-words'
    ),
  checkboxCell: 'py-3 px-4 w-10',
  checkboxHeader: 'py-2.5 px-4 w-10',
  dragCell: 'py-3 px-4 w-10',
  dragHeader: 'py-2.5 px-4 w-10',
  dragHandle:
    'hit-area flex items-center justify-center text-muted-foreground hover:text-foreground cursor-grab active:cursor-grabbing',
  empty: 'py-12 text-center text-sm text-muted-foreground',
  pageSelection: 'pb-3 text-xs text-muted-foreground',
  tfoot: 'border-t border-border-strong',
  tfootCell: 'font-semibold',
  loading: 'py-12 text-center text-sm text-muted-foreground',
}

/** Columns stop growing here, so one long-text cell can't stretch a column forever. */
const DEFAULT_MAX_COLUMN_WIDTH = '500px'

function defaultAlign<Row>(column: Column<Row>): 'left' | 'center' | 'right' {
  if (column.align) return column.align
  return column.type === 'number' ? 'right' : 'left'
}

function defaultCell<Row>(row: Row, column: Column<Row>): ReactNode {
  if (column.cell) return column.cell(row)
  const raw = row[column.key] as unknown
  if (raw === null || raw === undefined) return ''
  if (column.type === 'date') return formatRelativeDate(raw as number)
  if (column.type === 'number') return (raw as number).toLocaleString()
  return String(raw)
}

type DataTableRowProps<Row> = {
  row: Row
  rowKeyValue: string
  visibleColumns: Column<Row>[]
  overflow: 'wrap' | 'ellipsis'
  maxColumnWidth: string
  selectionMode: DataTableProps<Row>['selectionMode']
  selected: boolean
  reorder: boolean
  onSelect: () => void
  onRowClick?: (row: Row) => void
  /** 1-based, counting the header row — set when the body is windowed. */
  ariaRowIndex?: number
}

function DataTableRow<Row>({
  row,
  rowKeyValue,
  visibleColumns,
  overflow,
  maxColumnWidth,
  selectionMode,
  selected,
  reorder,
  onSelect,
  onRowClick,
  ariaRowIndex,
}: DataTableRowProps<Row>) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: rowKeyValue,
    disabled: !reorder,
  })

  // A row that does something on click is reachable and operable from the keyboard as well
  // (WCAG 2.1.1): it takes focus, and Enter or Space does what the click does.
  const interactive = selectionMode === 'single' || !!onRowClick
  const activate = () => {
    if (selectionMode === 'single') onSelect()
    onRowClick?.(row)
  }

  return (
    <tr
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={s.tr(selectionMode !== 'none' && selected, isDragging, interactive)}
      tabIndex={interactive ? 0 : undefined}
      aria-selected={selectionMode === 'single' ? selected : undefined}
      aria-rowindex={ariaRowIndex}
      data-window-row={ariaRowIndex !== undefined || undefined}
      onClick={activate}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
              e.preventDefault()
              activate()
            }
          : undefined
      }
    >
      {reorder && (
        <td className={s.dragCell} onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className={s.dragHandle}
            aria-label={kitMessages().dataTable.dragToReorder}
            {...attributes}
            {...listeners}
          >
            <Icon icon={DragIndicator} size="sm" />
          </button>
        </td>
      )}
      {selectionMode === 'multi' && (
        <td className={s.checkboxCell} onClick={(e) => e.stopPropagation()}>
          <Checkbox aria-label={kitMessages().dataTable.selectRow} checked={selected} onCheckedChange={onSelect} />
        </td>
      )}
      {visibleColumns.map((column) => {
        const overflowMode = column.overflow ?? overflow
        const value = defaultCell(row, column)
        return (
          <td
            key={column.key}
            style={{ maxWidth: column.maxWidth ?? (column.width ? undefined : maxColumnWidth) }}
            className={s.td(defaultAlign(column), overflowMode)}
            title={overflowMode === 'ellipsis' && typeof value === 'string' ? value : undefined}
          >
            {value}
          </td>
        )
      })}
    </tr>
  )
}

function HeaderCell<Row>({
  column,
  sort,
  onSort,
}: {
  column: Column<Row>
  sort: SortState | undefined
  onSort: () => void
}) {
  const active = sort?.key === column.key
  const asc = sort?.dir === 'asc'
  const align = defaultAlign(column)
  let ariaSort: 'none' | 'ascending' | 'descending' | undefined
  if (column.sortable) ariaSort = active ? (asc ? 'ascending' : 'descending') : 'none'
  // A custom header may hold its own controls, so it can't sit inside a button: the
  // cell itself takes focus and Enter/Space instead.
  const customSortable = Boolean(column.header && column.sortable)
  const onKeyDown = (e: KeyboardEvent<HTMLTableCellElement>) => {
    if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
    e.preventDefault()
    onSort()
  }

  return (
    <th
      style={{ width: column.width }}
      className={cn(s.th(active, align), customSortable && s.thSortable)}
      aria-sort={ariaSort}
      tabIndex={customSortable ? 0 : undefined}
      onClick={customSortable ? onSort : undefined}
      onKeyDown={customSortable ? onKeyDown : undefined}
    >
      <HeaderLabel column={column} active={active} asc={asc} align={align} onSort={onSort} />
    </th>
  )
}

/** What a header cell shows: the column's own header, a sort button, or its plain label. */
function HeaderLabel<Row>({
  column,
  active,
  asc,
  align,
  onSort,
}: {
  column: Column<Row>
  active: boolean
  asc: boolean
  align: 'left' | 'center' | 'right'
  onSort: () => void
}) {
  if (column.header) return column.header()
  if (!column.sortable) return <span className={s.thInner(align)}>{column.label}</span>
  const icon = active ? (asc ? ArrowUpward : ArrowDownward) : UnfoldMore
  return (
    <span className={s.thInner(align)}>
      <button type="button" className={s.sortButton(align)} onClick={onSort}>
        {column.label}
        <Icon icon={icon} size="xs" className={s.sortIcon(active)} />
      </button>
    </span>
  )
}

export function DataTable<Row>({
  columns,
  data,
  rowKey,
  filters,
  onFiltersChange,
  filterValues,
  defaultSort,
  sort,
  onSortChange,
  total,
  page,
  onPageChange,
  onPageSizeChange,
  pageSize = 50,
  pageSizeOptions = [25, 50, 100],
  paginate = true,
  overflow = 'ellipsis',
  maxColumnWidth = DEFAULT_MAX_COLUMN_WIDTH,
  selectionMode = 'none',
  selectedKeys,
  onSelectionChange,
  onRowClick,
  reorder: reorderProp = false,
  onReorder,
  settingsKey,
  loading = false,
  emptyMessage,
  footer,
  className,
}: DataTableProps<Row>) {
  const {
    values: filterState,
    setValue: setFilterValue,
    clearValue: clearFilterValue,
  } = useFilters({
    filterValues,
    onFiltersChange,
  })

  // With neither `filterValues` nor `onFiltersChange`, the table owns its filters — so it applies
  // them. Otherwise the app filters `data` (often on the server) and the table only renders it.
  // In server mode (`total` set) the table never filters: `data` is the page the server answered.
  const server = total !== undefined
  const ownsFilters = !server && filterValues === undefined && onFiltersChange === undefined
  const rows = ownsFilters && filters?.length ? applyFilters(data, filters, filterState) : data

  // Dragging a row inside one page of a sorted server list has no meaning, so it is refused.
  if (server && reorderProp && import.meta.env.DEV) {
    console.error('DataTable: `reorder` is not supported in server mode (`total` set); it is turned off.')
  }
  const reorder = reorderProp && !server

  const t = useDataTable({
    columns,
    data: rows,
    rowKey,
    defaultSort,
    sort,
    onSortChange,
    total,
    page,
    onPageChange,
    onPageSizeChange,
    pageSize,
    pageSizeOptions,
    paginate,
    overflow,
    selectionMode,
    selectedKeys,
    onSelectionChange,
    settingsKey,
  })

  // RFC 0151 §4.2 — an unpaged table of a few thousand rows draws only those near the viewport.
  // Not while reordering: a row dragged past the window would have nowhere to land.
  const windowed = !t.server && !paginate && !reorder && t.pageRows.length > WINDOW_THRESHOLD
  const {
    listRef: bodyRef,
    start: windowStart,
    end: windowEnd,
    padTop,
    padBottom,
  } = useWindowedRows<HTMLTableSectionElement>({ count: t.pageRows.length, enabled: windowed })
  const shownRows = windowed ? t.pageRows.slice(windowStart, windowEnd) : t.pageRows
  const columnCount = t.visibleColumns.length + (reorder ? 1 : 0) + (selectionMode === 'multi' ? 1 : 0)

  // Keyboard too (WCAG 2.1.1): focus the handle, Space to lift, arrows to move, Space to drop.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )
  const extraCols = (reorder ? 1 : 0) + (selectionMode === 'multi' ? 1 : 0)

  // `onReorder` gets the whole `data` array with the dragged row moved to the drop target — not
  // just the page on screen, which a paginated table would otherwise hand back truncated.
  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id || !onReorder) return
    const keys = data.map(rowKey)
    const oldIndex = keys.indexOf(String(active.id))
    const newIndex = keys.indexOf(String(over.id))
    if (oldIndex === -1 || newIndex === -1) return
    onReorder(arrayMove(data, oldIndex, newIndex))
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <div className={cn('min-w-0', className)} data-component="DataTable">
        <DataTableControlBar
          filters={filters}
          filterValues={filterState}
          onFilterChange={(key, value) => (value === undefined ? clearFilterValue(key) : setFilterValue(key, value))}
          paginate={paginate}
          pageSizeOptions={t.pageSizeOptions}
          pageSize={t.pageSize}
          onPageSizeChange={t.setPageSize}
          page={t.page}
          totalPages={t.totalPages}
          onPageChange={t.setPage}
          columns={columns}
          columnOrder={t.columnOrder}
          visibility={t.visibility}
          overflow={t.overflow}
          onReorder={t.setColumnOrder}
          onVisibleChange={t.setVisible}
          onOverflowChange={t.setOverflow}
        />
        {/* "Select all" in server mode selects the page on screen, not every match: say so. */}
        {t.server && selectionMode === 'multi' && t.allSelected && (
          <p className={s.pageSelection} role="status">
            {kitMessages().dataTable.pageSelected(t.pageRows.length, t.rowCount)}
          </p>
        )}
        <div className="w-full overflow-x-auto">
          <table className={s.table} aria-rowcount={windowed ? t.pageRows.length + 1 : undefined}>
            <thead className={s.thead}>
              <tr aria-rowindex={windowed ? 1 : undefined}>
                {reorder && <th className={s.dragHeader} />}
                {selectionMode === 'multi' && (
                  <th className={s.checkboxHeader}>
                    <Checkbox
                      aria-label={
                        t.server ? kitMessages().dataTable.selectAllOnPage : kitMessages().dataTable.selectAll
                      }
                      checked={t.allSelected ? true : t.someSelected ? 'indeterminate' : false}
                      onCheckedChange={() => t.toggleAll()}
                    />
                  </th>
                )}
                {t.visibleColumns.map((column) => (
                  <HeaderCell key={column.key} column={column} sort={t.sort} onSort={() => t.toggleSort(column.key)} />
                ))}
              </tr>
            </thead>
            <tbody ref={bodyRef}>
              {loading ? (
                <tr>
                  <td className={s.loading} colSpan={t.visibleColumns.length + extraCols}>
                    {kitMessages().dataTable.loading}
                  </td>
                </tr>
              ) : t.pageRows.length === 0 ? (
                <tr>
                  <td className={s.empty} colSpan={t.visibleColumns.length + extraCols}>
                    {emptyMessage ?? kitMessages().dataTable.noResults}
                  </td>
                </tr>
              ) : (
                <SortableContext items={shownRows.map(rowKey)} strategy={verticalListSortingStrategy}>
                  {padTop > 0 && (
                    <tr aria-hidden>
                      <td colSpan={columnCount} style={{ height: padTop, padding: 0 }} />
                    </tr>
                  )}
                  {shownRows.map((row, i) => {
                    const key = rowKey(row)
                    return (
                      <DataTableRow
                        key={key}
                        row={row}
                        rowKeyValue={key}
                        visibleColumns={t.visibleColumns}
                        overflow={t.overflow}
                        maxColumnWidth={maxColumnWidth}
                        selectionMode={selectionMode}
                        selected={t.selected.includes(key)}
                        reorder={reorder}
                        onSelect={() => t.toggleRow(key)}
                        onRowClick={onRowClick}
                        ariaRowIndex={windowed ? windowStart + i + 2 : undefined}
                      />
                    )
                  })}
                  {padBottom > 0 && (
                    <tr aria-hidden>
                      <td colSpan={columnCount} style={{ height: padBottom, padding: 0 }} />
                    </tr>
                  )}
                </SortableContext>
              )}
            </tbody>
            {footer && !loading && t.pageRows.length > 0 && (
              <tfoot className={s.tfoot}>
                <tr>
                  {extraCols > 0 && <td colSpan={extraCols} />}
                  {t.visibleColumns.map((column) => (
                    <td key={column.key} className={cn(s.td(defaultAlign(column), 'wrap'), s.tfootCell)}>
                      {footer[column.key]}
                    </td>
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </DndContext>
  )
}
