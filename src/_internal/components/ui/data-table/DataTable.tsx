import { Checkbox } from '../Checkbox'
import { Icon } from '../Icon'
import { DataTableControlBar } from './DataTableControlBar'
import { type Column, type DataTableProps } from './types'
import { useDataTable } from './use-data-table'
import { useFilters } from './use-filters'
import { cn, formatRelativeDate } from '@internal/lib'
import type { ReactNode } from 'react'
import { ArrowDownward, ArrowUpward, UnfoldMore } from '@internal/ui/icons'
const s = {
  table: 'w-full border-collapse',
  thead: 'border-b border-zinc-300',
  th: (active: boolean, align: string) =>
    cn(
      'py-2.5 px-4 text-sm font-semibold text-foreground select-none whitespace-nowrap',
      align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left',
      active && 'text-foreground'
    ),
  thSortable: 'cursor-pointer group',
  thInner: (align: string) =>
    cn('flex items-center gap-1', align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : ''),
  sortIcon: (active: boolean) => cn('transition-opacity', active ? 'opacity-100' : 'opacity-0 group-hover:opacity-40'),
  tr: (selected: boolean) =>
    cn(
      'border-b border-border last:border-0 hover:bg-muted/50 transition-colors',
      selected && 'bg-primary-subtle hover:bg-primary-subtle'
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
  empty: 'py-12 text-center text-sm text-muted-foreground',
  loading: 'py-12 text-center text-sm text-muted-foreground',
}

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
  selectionMode = 'none',
  selectedKeys,
  onSelectionChange,
  onRowClick,
  settingsKey,
  loading = false,
  emptyMessage = 'No results',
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

  const t = useDataTable({
    columns,
    data,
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

  return (
    <div className={className}>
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
      <table className={s.table}>
        <thead className={s.thead}>
          <tr>
            {selectionMode === 'multi' && (
              <th className={s.checkboxHeader}>
                <Checkbox
                  checked={t.allSelected ? true : t.someSelected ? 'indeterminate' : false}
                  onCheckedChange={() => t.toggleAll()}
                />
              </th>
            )}
            {t.visibleColumns.map((column) => {
              const active = t.sort?.key === column.key
              const align = defaultAlign(column)
              const icon = !active ? UnfoldMore : t.sort?.dir === 'asc' ? ArrowUpward : ArrowDownward
              return (
                <th
                  key={column.key}
                  style={{ width: column.width }}
                  className={cn(s.th(active, align), column.sortable && s.thSortable)}
                  onClick={() => column.sortable && t.toggleSort(column.key)}
                >
                  {column.header ? (
                    column.header()
                  ) : (
                    <span className={s.thInner(align)}>
                      {column.label}
                      {column.sortable && <Icon icon={icon} size="xs" className={s.sortIcon(active)} />}
                    </span>
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr>
              <td className={s.loading} colSpan={t.visibleColumns.length + (selectionMode === 'multi' ? 1 : 0)}>
                Loading…
              </td>
            </tr>
          ) : t.pageRows.length === 0 ? (
            <tr>
              <td className={s.empty} colSpan={t.visibleColumns.length + (selectionMode === 'multi' ? 1 : 0)}>
                {emptyMessage}
              </td>
            </tr>
          ) : (
            t.pageRows.map((row) => {
              const key = rowKey(row)
              const selected = t.selected.includes(key)
              return (
                <tr
                  key={key}
                  className={s.tr(selectionMode !== 'none' && selected)}
                  onClick={() => {
                    if (selectionMode === 'single') t.toggleRow(key)
                    onRowClick?.(row)
                  }}
                >
                  {selectionMode === 'multi' && (
                    <td className={s.checkboxCell} onClick={(e) => e.stopPropagation()}>
                      <Checkbox checked={selected} onCheckedChange={() => t.toggleRow(key)} />
                    </td>
                  )}
                  {t.visibleColumns.map((column) => {
                    const overflowMode = column.overflow ?? t.overflow
                    const value = defaultCell(row, column)
                    return (
                      <td
                        key={column.key}
                        className={s.td(defaultAlign(column), overflowMode)}
                        title={overflowMode === 'ellipsis' && typeof value === 'string' ? value : undefined}
                      >
                        {value}
                      </td>
                    )
                  })}
                </tr>
              )
            })
          )}
        </tbody>
      </table>
    </div>
  )
}
