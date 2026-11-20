import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type FetchPageArgs, sortParam, useServerTable } from './use-server-table'

type Row = { id: string }

function fakeServer(total = 120) {
  const calls: FetchPageArgs[] = []
  const pending: { args: FetchPageArgs; resolve: () => void }[] = []
  const fetchPage = (args: FetchPageArgs) => {
    calls.push(args)
    return new Promise<{ items: Row[]; total: number }>((resolve) => {
      const items = Array.from({ length: Math.min(args.limit, total - args.offset) }, (_, i) => ({
        id: String(args.offset + i),
      }))
      pending.push({ args, resolve: () => resolve({ items, total }) })
    })
  }
  const answerAll = async () => {
    await act(async () => {
      for (const p of pending.splice(0)) p.resolve()
    })
  }
  return { calls, pending, fetchPage, answerAll }
}

describe('sortParam', () => {
  it('writes the list contract’s sort', () => {
    expect(sortParam({ key: 'createdAt', dir: 'desc' })).toBe('-createdAt')
    expect(sortParam({ key: 'number', dir: 'asc' })).toBe('number')
    expect(sortParam(null)).toBeUndefined()
  })
})

describe('useServerTable', () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }))
  afterEach(() => vi.useRealTimers())

  it('asks for the first page and hands the table one page with its total', async () => {
    const server = fakeServer()
    const { result } = renderHook(() =>
      useServerTable(server.fetchPage, { pageSize: 50, defaultSort: { key: 'createdAt', dir: 'desc' } })
    )
    expect(result.current.tableProps.loading).toBe(true)
    expect(server.calls).toHaveLength(1)
    expect(server.calls[0]).toMatchObject({ limit: 50, offset: 0, sort: '-createdAt', filters: {} })

    await server.answerAll()
    expect(result.current.tableProps.data).toHaveLength(50)
    expect(result.current.tableProps.total).toBe(120)
    expect(result.current.loading).toBe(false)
  })

  it('pages by offset', async () => {
    const server = fakeServer()
    const { result } = renderHook(() => useServerTable(server.fetchPage, { pageSize: 50 }))
    await server.answerAll()
    act(() => result.current.tableProps.onPageChange(2))
    expect(server.calls.at(-1)).toMatchObject({ limit: 50, offset: 100 })
    await server.answerAll()
    expect(result.current.tableProps.data[0]).toEqual({ id: '100' })
  })

  it('goes back to the first page on a sort change', async () => {
    const server = fakeServer()
    const { result } = renderHook(() => useServerTable(server.fetchPage))
    await server.answerAll()
    act(() => result.current.tableProps.onPageChange(1))
    act(() => result.current.tableProps.onSortChange({ key: 'number', dir: 'asc' }))
    expect(result.current.tableProps.page).toBe(0)
    expect(server.calls.at(-1)).toMatchObject({ offset: 0, sort: 'number' })
  })

  it('debounces filter typing, asks once, and resets to the first page', async () => {
    const server = fakeServer()
    const { result } = renderHook(() => useServerTable(server.fetchPage, { debounceMs: 250 }))
    await server.answerAll()
    act(() => result.current.tableProps.onPageChange(1))
    const before = server.calls.length

    act(() => result.current.tableProps.onFiltersChange({ q: 'a' }))
    act(() => result.current.tableProps.onFiltersChange({ q: 'ac' }))
    act(() => result.current.tableProps.onFiltersChange({ q: 'acm' }))
    expect(result.current.tableProps.filterValues).toEqual({ q: 'acm' })
    // The page reset asks at once with the old filters; the typing asks once after the wait.
    const typed = () => server.calls.slice(before).filter((c) => c.filters.q)
    expect(typed()).toHaveLength(0)

    await act(async () => {
      vi.advanceTimersByTime(250)
    })
    await waitFor(() => expect(typed()).toHaveLength(1))
    expect(typed()[0]).toMatchObject({ offset: 0, filters: { q: 'acm' } })
  })

  it('aborts the stale request and drops its late answer', async () => {
    const server = fakeServer()
    const { result } = renderHook(() => useServerTable(server.fetchPage))
    await server.answerAll()

    act(() => result.current.tableProps.onPageChange(1))
    act(() => result.current.tableProps.onPageChange(2))
    const [stale, fresh] = server.pending.splice(0)
    expect(stale.args.signal.aborted).toBe(true)
    expect(fresh.args.signal.aborted).toBe(false)

    await act(async () => {
      fresh.resolve()
      stale.resolve()
    })
    expect(result.current.tableProps.data[0]).toEqual({ id: '100' })
  })

  it('reads the generated client’s { data, error } and reports an error', async () => {
    const { result } = renderHook(() =>
      useServerTable<Row>(() => Promise.resolve({ data: null, error: { message: 'Not allowed' } }))
    )
    await waitFor(() => expect(result.current.error).toBe('Not allowed'))
    expect(result.current.loading).toBe(false)
  })

  it('refresh asks for the same page again', async () => {
    const server = fakeServer()
    const { result } = renderHook(() => useServerTable(server.fetchPage))
    await server.answerAll()
    act(() => result.current.refresh())
    expect(server.calls).toHaveLength(2)
    expect(server.calls[1]).toMatchObject({ offset: 0 })
  })
})
