import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DataTable } from './DataTable'
import type { Column } from './types'

// RFC 0151 §4.2 — an unpaged table over 200 rows draws only those near the viewport.

type Row = { id: string; name: string }
const ROWS: Row[] = Array.from({ length: 3000 }, (_, i) => ({ id: String(i), name: `Row ${i}` }))
const COLUMNS: Column<Row>[] = [{ key: 'name', label: 'Name' }]

describe('DataTable — windowed when unpaged', () => {
  it('draws a window of the rows and counts all of them', () => {
    render(<DataTable columns={COLUMNS} data={ROWS} rowKey={(r) => r.id} paginate={false} />)
    const table = screen.getByRole('table')
    expect(table.getAttribute('aria-rowcount')).toBe('3001')
    const drawn = screen.getAllByRole('row').filter((row) => row.hasAttribute('data-window-row'))
    expect(drawn.length).toBeGreaterThan(10)
    expect(drawn.length).toBeLessThan(200)
    expect(drawn[0].getAttribute('aria-rowindex')).toBe('2')
  })

  it('a paged table, or one of 200 rows or fewer, is drawn as before', () => {
    const { unmount } = render(
      <DataTable columns={COLUMNS} data={ROWS.slice(0, 150)} rowKey={(r) => r.id} paginate={false} />
    )
    expect(screen.getAllByRole('row')).toHaveLength(151)
    expect(screen.getByRole('table').hasAttribute('aria-rowcount')).toBe(false)
    unmount()
    render(<DataTable columns={COLUMNS} data={ROWS} rowKey={(r) => r.id} pageSize={50} />)
    expect(screen.getAllByRole('row')).toHaveLength(51)
  })
})
