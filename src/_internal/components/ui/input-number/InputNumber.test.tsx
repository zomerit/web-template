import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { InputNumber } from './InputNumber'

describe('InputNumber — step/clamp/parse (RFC 0069 §5.3)', () => {
  it('steps up and down by the default integer step on arrow keys', async () => {
    const onValueChange = vi.fn()
    render(<InputNumber defaultValue={5} onValueChange={onValueChange} />)
    const input = screen.getByRole('spinbutton')

    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(onValueChange).toHaveBeenLastCalledWith(6)

    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(onValueChange).toHaveBeenLastCalledWith(5)
  })

  it('steps by 10x the step on shift+arrow', () => {
    const onValueChange = vi.fn()
    render(<InputNumber defaultValue={0} step={2} onValueChange={onValueChange} />)
    const input = screen.getByRole('spinbutton')

    fireEvent.keyDown(input, { key: 'ArrowUp', shiftKey: true })
    expect(onValueChange).toHaveBeenLastCalledWith(20)
  })

  it('clamps a typed value to [min, max] on commit', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<InputNumber defaultValue={0} min={0} max={10} onValueChange={onValueChange} />)
    const input = screen.getByRole('spinbutton')

    await user.clear(input)
    await user.type(input, '999')
    await user.tab() // blur commits

    expect(onValueChange).toHaveBeenLastCalledWith(10)
  })

  it('rounds a float value to the configured precision', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<InputNumber defaultValue={0} float precision={2} onValueChange={onValueChange} />)
    const input = screen.getByRole('spinbutton')

    await user.clear(input)
    await user.type(input, '1.23456')
    await user.tab()

    expect(onValueChange).toHaveBeenLastCalledWith(1.23)
  })

  it('marks the field invalid instead of committing unparsable text', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<InputNumber defaultValue={5} onValueChange={onValueChange} />)
    const input = screen.getByRole('spinbutton')

    await user.clear(input)
    await user.type(input, 'not-a-number')
    await user.tab()

    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('clears the value via the clear button', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<InputNumber defaultValue={5} clearable onValueChange={onValueChange} />)

    await user.click(screen.getByRole('button', { name: /clear/i }))
    expect(onValueChange).toHaveBeenLastCalledWith(null)
  })

  it('names the field for a screen reader when no label does', () => {
    render(<InputNumber aria-label="Qty" defaultValue={1} />)
    expect(screen.getByRole('spinbutton', { name: 'Qty' })).toBeInTheDocument()
  })
})
