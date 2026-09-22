import { Checkbox } from '../Checkbox'
import { Icon } from '../Icon'
import { applyFilters } from './apply-filters'
import { DataTableControlBar } from './DataTableControlBar'
import { type Column, type DataTableProps } from './types'
import { useDataTable } from './use-data-table'
import { useFilters } from './use-filters'
import { cn, formatRelativeDate } from '@internal/lib'
import type { ReactNode } from 'react'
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
      align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left',
      active && 'text-foreground'
    ),
  thSortable: 'cursor-pointer group',
  thInner: (align: string) =>
    cn('flex items-center gap-1', align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : ''),
  sortIcon: (active: boolean) =>
    cn(
      'transition-opacity',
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
      dragging && 'opacity-60 relative z-10 bg-surface'
    ),
  td: (align: string, overflow: string) =>
    cn(
      'py-3 px-4 text-sm text-foreground',
      align === 'right' && 'text-right',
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
          <button type="button" className={s.dragHandle} aria-label="Drag to reorder" {...attributes} {...listeners}>
            <Icon icon={DragIndicator} size="sm" />
          </button>
        </td>
      )}
      {selectionMode === 'multi' && (
        <td className={s.checkboxCell} onClick={(e) => e.stopPropagation()}>
          <Checkbox aria-label="Select row" checked={selected} onCheckedChange={onSelect} />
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

export function DataTable<Row>({
  columns,
  data,
  rowKey,
  filters,
  onFiltersChange,
  filterValues,
  defaultSort,
  pageSize = 50,
  pageSizeOptions = [25, 50, 100],
  paginate = true,
  overflow = 'ellipsis',
  maxColumnWidth = DEFAULT_MAX_COLUMN_WIDTH,
  selectionMode = 'none',
  selectedKeys,
  onSelectionChange,
  onRowClick,
  reorder = false,
  onReorder,
  settingsKey,
  loading = false,
  emptyMessage = 'No results',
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
  const ownsFilters = filterValues === undefined && onFiltersChange === undefined
  const rows = ownsFilters && filters?.length ? applyFilters(data, filters, filterState) : data

  const t = useDataTable({
    columns,
    data: rows,
    rowKey,
    defaultSort,
    pageSize,
    pageSizeOptions,
    paginate,
    overflow,
    selectionMode,
    selectedKeys,
    onSelectionChange,
    settingsKey,
  })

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
      <div className={cn('min-w-0', className)}>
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
        <div className="w-full overflow-x-auto">
          <table className={s.table}>
            <thead className={s.thead}>
              <tr>
                {reorder && <th className={s.dragHeader} />}
                {selectionMode === 'multi' && (
                  <th className={s.checkboxHeader}>
                    <Checkbox
                      aria-label="Select all rows"
                      checked={t.allSelected ? true : t.someSelected ? 'indeterminate' : false}
                      onCheckedChange={() => t.toggleAll()}
                    />
                  </th>
                )}
                {t.visibleColumns.map((column) => {
                  const active = t.sort?.key === column.key
                  const align = defaultAlign(column)
                  const icon = !active ? UnfoldMore : t.sort?.dir === 'asc' ? ArrowUpward : ArrowDownward
                  const ariaSort = !column.sortable
                    ? undefined
                    : !active
                      ? 'none'
                      : t.sort?.dir === 'asc'
                        ? 'ascending'
                        : 'descending'
                  // A custom header may hold its own controls, so it can't sit inside a button: the
                  // cell itself takes focus and Enter/Space instead.
                  const customSortable = Boolean(column.header && column.sortable)
                  return (
                    <th
                      key={column.key}
                      style={{ width: column.width }}
                      className={cn(s.th(active, align), customSortable && s.thSortable)}
                      aria-sort={ariaSort}
                      tabIndex={customSortable ? 0 : undefined}
                      onClick={customSortable ? () => t.toggleSort(column.key) : undefined}
                      onKeyDown={
                        customSortable
                          ? (e) => {
                              if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
                              e.preventDefault()
                              t.toggleSort(column.key)
                            }
                          : undefined
                      }
                    >
                      {column.header ? (
                        column.header()
                      ) : column.sortable ? (
                        <span className={s.thInner(align)}>
                          <button
                            type="button"
                            className={s.sortButton(align)}
                            onClick={() => t.toggleSort(column.key)}
                          >
                            {column.label}
                            <Icon icon={icon} size="xs" className={s.sortIcon(active)} />
                          </button>
                        </span>
                      ) : (
                        <span className={s.thInner(align)}>{column.label}</span>
                      )}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td className={s.loading} colSpan={t.visibleColumns.length + extraCols}>
                    Loading…
                  </td>
                </tr>
              ) : t.pageRows.length === 0 ? (
                <tr>
                  <td className={s.empty} colSpan={t.visibleColumns.length + extraCols}>
                    {emptyMessage}
                  </td>
                </tr>
              ) : (
                <SortableContext items={t.pageRows.map(rowKey)} strategy={verticalListSortingStrategy}>
                  {t.pageRows.map((row) => {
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
                      />
                    )
                  })}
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
