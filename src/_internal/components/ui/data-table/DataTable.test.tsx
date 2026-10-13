import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DataTable } from './DataTable'
import type { Column } from './types'

type Row = { id: string; name: string; count: number }

const ROWS: Row[] = [
  { id: '1', name: 'Charlie', count: 3 },
  { id: '2', name: 'Alpha', count: 1 },
  { id: '3', name: 'Bravo', count: 2 },
]

const COLUMNS: Column<Row>[] = [
  { key: 'name', label: 'Name', sortable: true },
  { key: 'count', label: 'Count', type: 'number', sortable: true },
]

function rowNames() {
  return screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent)
}

describe('DataTable — sort + selection (RFC 0069 §5.3)', () => {
  it('renders one row per data item, in the given order by default', () => {
    render(<DataTable columns={COLUMNS} data={ROWS} rowKey={(r) => r.id} paginate={false} />)
    expect(rowNames()).toEqual(['Charlie', 'Alpha', 'Bravo'])
  })

  it('sorts ascending then descending on repeated header clicks', async () => {
    const user = userEvent.setup()
    render(<DataTable columns={COLUMNS} data={ROWS} rowKey={(r) => r.id} paginate={false} />)

    await user.click(screen.getByRole('button', { name: /name/i }))
    expect(rowNames()).toEqual(['Alpha', 'Bravo', 'Charlie'])

    await user.click(screen.getByRole('button', { name: /name/i }))
    expect(rowNames()).toEqual(['Charlie', 'Bravo', 'Alpha'])
  })

  it('reports single selection via onSelectionChange when a row is clicked', async () => {
    const user = userEvent.setup()
    const onSelectionChange = vi.fn()
    render(
      <DataTable
        columns={COLUMNS}
        data={ROWS}
        rowKey={(r) => r.id}
        paginate={false}
        selectionMode="single"
        selectedKeys={[]}
        onSelectionChange={onSelectionChange}
      />
    )

    const rows = screen.getAllByRole('row').slice(1)
    await user.click(rows[1]) // Alpha row (id '2')
    expect(onSelectionChange).toHaveBeenCalledWith(['2'])
  })

  it('toggles all rows via the header checkbox in multi-selection mode', async () => {
    const user = userEvent.setup()
    const onSelectionChange = vi.fn()
    render(
      <DataTable
        columns={COLUMNS}
        data={ROWS}
        rowKey={(r) => r.id}
        paginate={false}
        selectionMode="multi"
        selectedKeys={[]}
        onSelectionChange={onSelectionChange}
      />
    )

    const headerCheckbox = screen.getAllByRole('checkbox')[0]
    await user.click(headerCheckbox)
    expect(onSelectionChange).toHaveBeenCalledWith(['1', '2', '3'])
  })

  it('caps cell width at 500px by default, and honours per-column overrides', () => {
    const columns: Column<Row>[] = [
      { key: 'name', label: 'Name' },
      { key: 'count', label: 'Count', maxWidth: '120px' },
    ]
    render(<DataTable columns={columns} data={ROWS} rowKey={(r) => r.id} paginate={false} />)

    const cells = within(screen.getAllByRole('row')[1]).getAllByRole('cell')
    expect(cells[0]).toHaveStyle({ maxWidth: '500px' })
    expect(cells[1]).toHaveStyle({ maxWidth: '120px' })
  })

  it('leaves cells uncapped when the column sets an explicit width', () => {
    const columns: Column<Row>[] = [{ key: 'name', label: 'Name', width: '700px' }]
    render(<DataTable columns={columns} data={ROWS} rowKey={(r) => r.id} paginate={false} />)

    const cell = within(screen.getAllByRole('row')[1]).getAllByRole('cell')[0]
    expect(cell.style.maxWidth).toBe('')
  })

  it('shows columns added after mount, such as ones built from data that loads later', () => {
    const { rerender } = render(
      <DataTable columns={[COLUMNS[0], { key: 'id', label: 'Id' }]} data={ROWS} rowKey={(r) => r.id} />
    )
    expect(screen.queryByRole('columnheader', { name: /Count/ })).toBeNull()
    rerender(<DataTable columns={[...COLUMNS, { key: 'id', label: 'Id' }]} data={ROWS} rowKey={(r) => r.id} />)
    // A new column lands where the app put it, not at the end.
    expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Name', 'Count', 'Id'])
  })

  it('shows the empty message when there is no data', () => {
    render(<DataTable columns={COLUMNS} data={[]} rowKey={(r) => r.id} paginate={false} emptyMessage="Nothing here" />)
    expect(screen.getByText('Nothing here')).toBeInTheDocument()
  })
})

describe('DataTable — footer', () => {
  const footer = { name: 'Total', count: '6' }

  it('pins the footer below the rows, however they are sorted', async () => {
    const user = userEvent.setup()
    render(<DataTable columns={COLUMNS} data={ROWS} rowKey={(r) => r.id} paginate={false} footer={footer} />)

    await user.click(screen.getByRole('button', { name: /name/i }))
    const rows = screen.getAllByRole('row')
    const last = within(rows[rows.length - 1]).getAllByRole('cell')
    expect(last.map((c) => c.textContent)).toEqual(['Total', '6'])
  })

  it('leaves a column without a footer entry empty', () => {
    render(<DataTable columns={COLUMNS} data={ROWS} rowKey={(r) => r.id} paginate={false} footer={{ name: 'Total' }} />)
    const rows = screen.getAllByRole('row')
    expect(
      within(rows[rows.length - 1])
        .getAllByRole('cell')
        .map((c) => c.textContent)
    ).toEqual(['Total', ''])
  })

  it('shows no footer on an empty table', () => {
    render(<DataTable columns={COLUMNS} data={[]} rowKey={(r) => r.id} paginate={false} footer={footer} />)
    expect(screen.queryByText('Total')).not.toBeInTheDocument()
  })
})

describe('DataTable — filters, sort semantics, reorder', () => {
  const NAME_FILTER = [{ key: 'name', label: 'Search name', type: 'text' as const }]

  it('filters rows itself when it owns the filters', async () => {
    const user = userEvent.setup()
    render(<DataTable columns={COLUMNS} data={ROWS} rowKey={(r) => r.id} paginate={false} filters={NAME_FILTER} />)

    await user.type(screen.getByPlaceholderText('Search name'), 'br')
    expect(rowNames()).toEqual(['Bravo'])
  })

  it('leaves data alone when the app handles filtering', () => {
    render(
      <DataTable
        columns={COLUMNS}
        data={ROWS}
        rowKey={(r) => r.id}
        paginate={false}
        filters={NAME_FILTER}
        filterValues={{ name: 'br' }}
        onFiltersChange={vi.fn()}
      />
    )
    expect(rowNames()).toEqual(['Charlie', 'Alpha', 'Bravo'])
  })

  it('exposes sort state on the header and sorts from the keyboard', async () => {
    const user = userEvent.setup()
    render(<DataTable columns={COLUMNS} data={ROWS} rowKey={(r) => r.id} paginate={false} />)

    const header = screen.getByRole('columnheader', { name: /name/i })
    expect(header).toHaveAttribute('aria-sort', 'none')

    screen.getByRole('button', { name: /name/i }).focus()
    await user.keyboard('{Enter}')
    expect(header).toHaveAttribute('aria-sort', 'ascending')
    expect(rowNames()).toEqual(['Alpha', 'Bravo', 'Charlie'])
  })
})
