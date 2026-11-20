import { FilterBar } from './filters/FilterBar'
import { ColumnSettingsPopover } from './ColumnSettingsPopover'
import { DataTablePagination } from './DataTablePagination'
import type { Column, FilterField, FilterValue, FilterValues } from './types'

const s = {
  root: 'flex flex-col gap-3 pb-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between',
  right: 'flex w-full items-center justify-between gap-2 sm:ms-auto sm:w-auto sm:justify-end',
}

export type DataTableControlBarProps<Row> = {
  filters?: FilterField[]
  filterValues: FilterValues
  onFilterChange: (key: string, value: FilterValue | undefined) => void

  paginate: boolean
  pageSizeOptions: number[]
  pageSize: number
  onPageSizeChange: (size: number) => void

  page: number
  totalPages: number
  onPageChange: (page: number) => void

  columns: Column<Row>[]
  columnOrder: string[]
  visibility: Record<string, boolean>
  overflow: 'wrap' | 'ellipsis'
  onReorder: (order: string[]) => void
  onVisibleChange: (key: string, visible: boolean) => void
  onOverflowChange: (overflow: 'wrap' | 'ellipsis') => void
}

export function DataTableControlBar<Row>({
  filters,
  filterValues,
  onFilterChange,
  paginate,
  pageSizeOptions,
  pageSize,
  onPageSizeChange,
  page,
  totalPages,
  onPageChange,
  columns,
  columnOrder,
  visibility,
  overflow,
  onReorder,
  onVisibleChange,
  onOverflowChange,
}: DataTableControlBarProps<Row>) {
  return (
    <div className={s.root} data-part="control-bar">
      {filters && filters.length > 0 ? (
        <FilterBar fields={filters} values={filterValues} onChange={onFilterChange} />
      ) : (
        <div />
      )}
      <div className={s.right}>
        {paginate && <DataTablePagination page={page} totalPages={totalPages} onPageChange={onPageChange} />}
        <ColumnSettingsPopover
          columns={columns}
          columnOrder={columnOrder}
          visibility={visibility}
          overflow={overflow}
          paginate={paginate}
          pageSizeOptions={pageSizeOptions}
          pageSize={pageSize}
          onReorder={onReorder}
          onVisibleChange={onVisibleChange}
          onOverflowChange={onOverflowChange}
          onPageSizeChange={onPageSizeChange}
        />
      </div>
    </div>
  )
}
