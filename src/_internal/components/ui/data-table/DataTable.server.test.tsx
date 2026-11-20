import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DataTable } from './DataTable'
import type { Column, FilterField } from './types'

// RFC 0151 §4.2 — with `total` set, `data` is the page the server answered, taken as given.

type Row = { id: string; name: string; count: number }

const PAGE: Row[] = [
  { id: '7', name: 'Zulu', count: 9 },
  { id: '3', name: 'Alpha', count: 1 },
  { id: '5', name: 'Mike', count: 4 },
]

const COLUMNS: Column<Row>[] = [
  { key: 'name', label: 'Name', sortable: true },
  { key: 'count', label: 'Count', type: 'number', sortable: true },
]

const FILTERS: FilterField[] = [{ key: 'name', label: 'Name', type: 'text' }]

function rowNames() {
  return screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent)
}

describe('DataTable — server mode', () => {
  it('draws data as given, unsorted and unsliced, even with a sort', () => {
    render(
      <DataTable
        columns={COLUMNS}
        data={PAGE}
        rowKey={(r) => r.id}
        total={1234}
        page={0}
        pageSize={2}
        sort={{ key: 'name', dir: 'asc' }}
      />
    )
    expect(rowNames()).toEqual(['Zulu', 'Alpha', 'Mike'])
  })

  it('asks for a sort instead of sorting, and goes back to the first page', async () => {
    const user = userEvent.setup()
    const onSortChange = vi.fn()
    const onPageChange = vi.fn()
    render(
      <DataTable
        columns={COLUMNS}
        data={PAGE}
        rowKey={(r) => r.id}
        total={1234}
        page={3}
        onPageChange={onPageChange}
        sort={null}
        onSortChange={onSortChange}
      />
    )
    await user.click(screen.getByRole('button', { name: /name/i }))
    expect(onSortChange).toHaveBeenCalledWith({ key: 'name', dir: 'asc' })
    expect(onPageChange).toHaveBeenCalledWith(0)
    expect(rowNames()).toEqual(['Zulu', 'Alpha', 'Mike'])
  })

  it('reads its pages from total and reports a 0-based page', async () => {
    const user = userEvent.setup()
    const onPageChange = vi.fn()
    render(
      <DataTable
        columns={COLUMNS}
        data={PAGE}
        rowKey={(r) => r.id}
        total={250}
        pageSize={50}
        page={0}
        onPageChange={onPageChange}
      />
    )
    expect(screen.getByRole('button', { name: 'Page 5' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Page 6' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Next page' }))
    expect(onPageChange).toHaveBeenCalledWith(1)
  })

  it('shows the page it is told to', () => {
    render(<DataTable columns={COLUMNS} data={PAGE} rowKey={(r) => r.id} total={250} pageSize={50} page={2} />)
    expect(screen.getByRole('button', { name: 'Page 3' }).getAttribute('aria-current')).toBe('page')
  })

  it('never filters data itself, even with uncontrolled filters', async () => {
    const user = userEvent.setup()
    render(<DataTable columns={COLUMNS} data={PAGE} rowKey={(r) => r.id} total={3} filters={FILTERS} />)
    await user.type(screen.getByPlaceholderText('Name'), 'Alpha')
    expect(rowNames()).toEqual(['Zulu', 'Alpha', 'Mike'])
  })

  it('"select all" selects the page on screen, and says so', async () => {
    const user = userEvent.setup()
    const onSelectionChange = vi.fn()
    render(
      <DataTable
        columns={COLUMNS}
        data={PAGE}
        rowKey={(r) => r.id}
        total={1234}
        selectionMode="multi"
        onSelectionChange={onSelectionChange}
      />
    )
    await user.click(screen.getByRole('checkbox', { name: 'Select all rows on this page' }))
    expect(onSelectionChange).toHaveBeenLastCalledWith(['7', '3', '5'])
    expect(screen.getByText('All 3 rows on this page are selected. 1234 rows match.').getAttribute('role')).toBe(
      'status'
    )
  })

  it('refuses reorder with a console error and draws no drag handles', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<DataTable columns={COLUMNS} data={PAGE} rowKey={(r) => r.id} total={3} reorder onReorder={() => {}} />)
    expect(error).toHaveBeenCalledWith(expect.stringContaining('not supported in server mode'))
    expect(screen.queryByRole('button', { name: 'Drag to reorder' })).toBeNull()
    error.mockRestore()
  })
})

describe('DataTable — controlled sort in client mode', () => {
  it('sorts by the sort it is given', () => {
    render(
      <DataTable
        columns={COLUMNS}
        data={PAGE}
        rowKey={(r) => r.id}
        paginate={false}
        sort={{ key: 'count', dir: 'desc' }}
      />
    )
    expect(rowNames()).toEqual(['Zulu', 'Mike', 'Alpha'])
  })
})
