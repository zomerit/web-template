import { Select } from './Select'
import type { SelectItem } from './types'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

/** Radix renders the listbox in a portal only once the trigger is opened. */
async function open(items: SelectItem[]) {
  render(<Select items={items} value="" onValueChange={vi.fn()} />)
  await userEvent.click(screen.getByRole('combobox'))
}

describe('Select — grouped items', () => {
  it('renders a group label with its options', async () => {
    await open([
      { groupLabel: 'Recommended for you' },
      { value: 'a', label: 'Screens' },
      { value: 'b', label: 'Source code' },
    ])

    expect(screen.getByText('Recommended for you')).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Screens' })).toBeInTheDocument()
  })

  it('renders two groups separated by a divider', async () => {
    await open([
      { groupLabel: 'Recommended for you' },
      { value: 'a', label: 'Screens' },
      { separator: true },
      { groupLabel: 'Everything else' },
      { value: 'b', label: 'Team history' },
    ])

    expect(screen.getByText('Recommended for you')).toBeInTheDocument()
    expect(screen.getByText('Everything else')).toBeInTheDocument()
    expect(screen.getAllByRole('option')).toHaveLength(2)
  })

  it('renders ungrouped options with no label at all', async () => {
    await open([
      { value: 'a', label: 'Screens' },
      { value: 'b', label: 'Source code' },
    ])
    expect(screen.getAllByRole('option')).toHaveLength(2)
  })

  it('renders options that precede the first group label', async () => {
    await open([{ value: 'a', label: 'Screens' }, { groupLabel: 'Everything else' }, { value: 'b', label: 'Logs' }])

    expect(screen.getAllByRole('option')).toHaveLength(2)
    expect(screen.getByText('Everything else')).toBeInTheDocument()
  })

  it('drops a group label with nothing under it', async () => {
    await open([
      { groupLabel: 'Recommended for you' },
      { groupLabel: 'Everything else' },
      { value: 'b', label: 'Logs' },
    ])

    expect(screen.queryByText('Recommended for you')).not.toBeInTheDocument()
    expect(screen.getByText('Everything else')).toBeInTheDocument()
  })
})
