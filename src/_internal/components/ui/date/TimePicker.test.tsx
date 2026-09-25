import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { TimePicker } from './TimePicker'

/** jsdom has no layout: give a wheel the geometry of a 144px column of 32px rows, scrolled to `index`. */
function scrollWheel(listbox: HTMLElement, index: number) {
  Array.from(listbox.children).forEach((option, i) => {
    Object.defineProperty(option, 'offsetTop', { configurable: true, value: 56 + i * 32 })
    Object.defineProperty(option, 'offsetHeight', { configurable: true, value: 32 })
  })
  Object.defineProperty(listbox, 'clientHeight', { configurable: true, value: 144 })
  listbox.scrollTop = index * 32
  fireEvent.scroll(listbox)
}

describe('TimePicker — confirms on OK only', () => {
  it('opens on the current value without reporting a change', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<TimePicker value={new Date(2026, 0, 15, 9, 30)} onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: 'Select time' }))

    expect(screen.getByRole('option', { name: '09', selected: true })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: '30', selected: true })).toBeInTheDocument()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('does not report scrolling, and returns the draft once on OK', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<TimePicker value={new Date(2026, 0, 15, 9, 30)} onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: 'Select time' }))
    const hourWheel = screen.getByRole('listbox', { name: 'Hour' })
    scrollWheel(hourWheel, 14)
    await waitFor(() =>
      expect(within(hourWheel).getByRole('option', { name: '14' })).toHaveAttribute('aria-selected', 'true')
    )
    expect(onChange).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'OK' }))
    expect(onChange).toHaveBeenCalledTimes(1)
    const confirmed = onChange.mock.calls[0][0] as Date
    expect([confirmed.getDate(), confirmed.getHours(), confirmed.getMinutes()]).toEqual([15, 14, 30])
    expect(screen.queryByRole('listbox', { name: 'Hour' })).not.toBeInTheDocument()
  })

  it('discards the draft when the popover closes without OK', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<TimePicker value={new Date(2026, 0, 15, 9, 30)} onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: 'Select time' }))
    await user.keyboard('{Escape}')

    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Select time' })).toHaveTextContent('09:30')
  })
})
