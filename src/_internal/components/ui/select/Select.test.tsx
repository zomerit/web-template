import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Select } from './Select'
import type { SelectItem } from './types'

const ITEMS: SelectItem[] = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Bravo' },
  { value: 'c', label: 'Charlie' },
]

describe('Select — single select, keyboard nav, clearable (RFC 0069 §5.3)', () => {
  it('opens on click and selects an item, closing the listbox', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Select items={ITEMS} placeholder="Pick one" onValueChange={onValueChange} />)

    await user.click(screen.getByRole('combobox'))
    await user.click(await screen.findByRole('option', { name: 'Bravo' }))

    expect(onValueChange).toHaveBeenCalledWith('b')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('navigates and selects with the keyboard (arrow keys + enter)', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Select items={ITEMS} placeholder="Pick one" onValueChange={onValueChange} />)

    const trigger = screen.getByRole('combobox')
    trigger.focus()
    await user.keyboard('{ArrowDown}') // open + highlight first
    await user.keyboard('{ArrowDown}') // move to Bravo
    await user.keyboard('{Enter}')

    expect(onValueChange).toHaveBeenCalledWith('b')
  })

  it('shows a clear button once a value is selected and clears it', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Select items={ITEMS} value="a" clearable onValueChange={onValueChange} />)

    await user.click(screen.getByRole('button', { name: /clear/i }))
    expect(onValueChange).toHaveBeenCalledWith(undefined)
  })
})

describe('Select — multi-select (RFC 0069 §5.3)', () => {
  it('toggles items on and off, tracking the running selection', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Select items={ITEMS} multiple value={[]} onValueChange={onValueChange} />)

    await user.click(screen.getByRole('button'))
    await user.click(await screen.findByText('Alpha'))
    expect(onValueChange).toHaveBeenLastCalledWith(['a'])
  })

  it('clears every selection via the footer Clear action', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Select items={ITEMS} multiple value={['a', 'b']} onValueChange={onValueChange} />)

    await user.click(screen.getByRole('button'))
    await user.click(await screen.findByText('Clear'))
    expect(onValueChange).toHaveBeenLastCalledWith([])
  })
})

describe('Select — read-only and disabled', () => {
  it('shows a read-only value without opening, picking or clearing', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Select items={ITEMS} value="a" clearable readOnly onValueChange={onValueChange} />)

    const trigger = screen.getByRole('combobox')
    expect(trigger).toHaveAttribute('aria-readonly', 'true')
    expect(trigger).toHaveTextContent('Alpha')
    expect(screen.queryByRole('button', { name: /clear/i })).not.toBeInTheDocument()

    await user.click(trigger)
    trigger.focus()
    await user.keyboard('{ArrowDown}{Enter}b')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('keeps a read-only multi-select closed', async () => {
    const user = userEvent.setup()
    render(<Select items={ITEMS} multiple value={['a']} readOnly onValueChange={vi.fn()} />)

    await user.click(screen.getByRole('button'))
    expect(screen.queryByText('Bravo')).not.toBeInTheDocument()
  })

  it('hides the clear button of a disabled select', () => {
    render(<Select items={ITEMS} value="a" clearable disabled onValueChange={vi.fn()} />)

    expect(screen.getByRole('combobox')).toBeDisabled()
    expect(screen.queryByRole('button', { name: /clear/i })).not.toBeInTheDocument()
  })
})
