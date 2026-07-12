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

    await user.click(screen.getByRole('columnheader', { name: /name/i }))
    expect(rowNames()).toEqual(['Alpha', 'Bravo', 'Charlie'])

    await user.click(screen.getByRole('columnheader', { name: /name/i }))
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

  it('shows the empty message when there is no data', () => {
    render(<DataTable columns={COLUMNS} data={[]} rowKey={(r) => r.id} paginate={false} emptyMessage="Nothing here" />)
    expect(screen.getByText('Nothing here')).toBeInTheDocument()
  })
})
