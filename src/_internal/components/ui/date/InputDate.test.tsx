import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Dialog, DialogContent, DialogTitle } from '../Dialog'
import { InputDate } from './InputDate'

describe('InputDate — parse/format round-trip (RFC 0069 §5.3)', () => {
  it('formats the initial value using the default yyyy-MM-dd pattern', () => {
    render(<InputDate defaultValue={new Date(2026, 0, 15)} />)
    expect(screen.getByDisplayValue('2026-01-15')).toBeInTheDocument()
  })

  it('parses typed text back into a Date on blur/commit', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<InputDate onValueChange={onValueChange} />)

    const input = screen.getByPlaceholderText('yyyy-MM-dd')
    await user.type(input, '2026-03-07')
    await user.tab()

    expect(onValueChange).toHaveBeenCalledTimes(1)
    const committed = onValueChange.mock.calls[0][0] as Date
    expect(committed.getFullYear()).toBe(2026)
    expect(committed.getMonth()).toBe(2)
    expect(committed.getDate()).toBe(7)
  })

  it('marks the field invalid instead of committing unparsable text', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<InputDate onValueChange={onValueChange} />)

    const input = screen.getByPlaceholderText('yyyy-MM-dd')
    await user.type(input, 'not a date')
    await user.tab()

    expect(onValueChange).not.toHaveBeenCalled()
    expect(input).toHaveAttribute('aria-invalid', 'true')
  })

  it('respects a custom format pattern for both directions', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<InputDate format="MM/dd/yyyy" onValueChange={onValueChange} />)

    const input = screen.getByPlaceholderText('MM/dd/yyyy')
    await user.type(input, '03/07/2026')
    await user.tab()

    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(screen.getByDisplayValue('03/07/2026')).toBeInTheDocument()
  })

  it('clears the value when the text is emptied on a controlled field', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<InputDate defaultValue={new Date(2026, 0, 15)} onValueChange={onValueChange} />)

    const input = screen.getByDisplayValue('2026-01-15')
    await user.clear(input)
    await user.tab()

    expect(onValueChange).toHaveBeenLastCalledWith(null)
  })
})

describe('InputDate — inside a modal Dialog', () => {
  it('lets the time wheels scroll past the dialog scroll lock', async () => {
    const user = userEvent.setup()
    render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Edit row</DialogTitle>
          <InputDate withTime defaultValue={new Date(2026, 0, 15, 9, 30)} />
        </DialogContent>
      </Dialog>
    )

    await user.click(screen.getByRole('button', { name: 'Choose date' }))
    const hours = await screen.findByRole('listbox', { name: 'Hour' })
    const wheel = new WheelEvent('wheel', { deltaY: 40, bubbles: true, cancelable: true })
    hours.dispatchEvent(wheel)

    expect(wheel.defaultPrevented).toBe(false)
  })
})
