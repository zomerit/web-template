import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Select } from './Select'
import type { SelectOption } from './types'
import { SELECT_SEARCH_DEBOUNCE_MS } from './use-select-search'

// RFC 0151 §4.2 — the app answers the search; the kit only debounces it and keeps the label.

const ACME: SelectOption = { value: 'c1', label: 'Acme' }
const GLOBEX: SelectOption = { value: 'c2', label: 'Globex' }

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }))
afterEach(() => vi.useRealTimers())

/** One change per keystroke, as typing makes. */
function typeInSearch(text: string) {
  const input = screen.getByPlaceholderText('Search…')
  for (let i = 1; i <= text.length; i++) fireEvent.change(input, { target: { value: text.slice(0, i) } })
}

describe('Select — remote search', () => {
  it('typing calls onSearch once, after the pause', async () => {
    const onSearch = vi.fn()
    render(<Select items={[ACME, GLOBEX]} value="" onValueChange={vi.fn()} onSearch={onSearch} />)
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(screen.getByRole('combobox'))

    typeInSearch('glo')
    expect(onSearch).not.toHaveBeenCalled()
    await act(async () => {
      vi.advanceTimersByTime(SELECT_SEARCH_DEBOUNCE_MS)
    })
    expect(onSearch).toHaveBeenCalledTimes(1)
    expect(onSearch).toHaveBeenCalledWith('glo')
  })

  it('stops filtering locally: the items shown are the app’s answer', async () => {
    render(<Select items={[ACME, GLOBEX]} value="" onValueChange={vi.fn()} onSearch={vi.fn()} />)
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(screen.getByRole('combobox'))
    typeInSearch('zzz')
    expect(screen.getAllByRole('option')).toHaveLength(2)
  })

  it('the chosen label survives a new list', () => {
    function Picker() {
      const [items, setItems] = useState<SelectOption[]>([ACME, GLOBEX])
      return (
        <>
          <Select items={items} value="c1" onValueChange={vi.fn()} onSearch={vi.fn()} selectedOption={ACME} />
          <button type="button" onClick={() => setItems([GLOBEX])}>
            New list
          </button>
        </>
      )
    }
    render(<Picker />)
    expect(screen.getByRole('combobox').textContent).toContain('Acme')
    act(() => screen.getByRole('button', { name: 'New list' }).click())
    expect(screen.getByRole('combobox').textContent).toContain('Acme')
  })

  it('keeps the chosen labels of a multiple select', () => {
    render(
      <Select
        multiple
        items={[GLOBEX]}
        value={['c1', 'c2']}
        onValueChange={vi.fn()}
        onSearch={vi.fn()}
        selectedOptions={[ACME]}
      />
    )
    expect(screen.getByRole('button').textContent).toContain('Acme · 2')
  })

  it('stays usable while loading, and says it is searching', async () => {
    render(<Select items={[]} value="" onValueChange={vi.fn()} onSearch={vi.fn()} loading />)
    const trigger = screen.getByRole('combobox')
    expect(trigger).not.toBeDisabled()
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(trigger)
    expect(screen.getByText('Searching…')).toBeInTheDocument()
    expect(screen.queryByText('No results')).toBeNull()
  })

  it('without onSearch, a loading select is still locked and filters locally', () => {
    render(<Select items={[ACME]} value="" onValueChange={vi.fn()} loading />)
    expect(screen.getByRole('combobox')).toBeDisabled()
  })
})
