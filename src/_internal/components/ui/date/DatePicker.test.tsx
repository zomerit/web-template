import { fireEvent, render, screen } from '@testing-library/react'
import { format } from 'date-fns'
import { describe, expect, it } from 'vitest'
import { DatePicker } from './DatePicker'

/** The visible day cell for a day-of-month, ignoring adjacent-month duplicates. */
function dayCell(label: string) {
  const cells = screen.getAllByRole('gridcell').filter((el) => el.textContent === label)
  expect(cells).toHaveLength(1)
  return cells[0]
}

describe('DatePicker — dayClassName', () => {
  const month = new Date(2026, 0, 1)
  const selected = [new Date(2026, 0, 10), new Date(2026, 0, 20)]
  const cutoff = new Date(2026, 0, 15)

  it('tints individual day cells and overrides the built-in selected styling', () => {
    render(
      <DatePicker
        mode="multiple"
        month={month}
        value={selected}
        dayClassName={(date, state) =>
          state.selected ? (date < cutoff ? 'bg-muted text-muted-foreground' : 'bg-success text-white') : undefined
        }
      />
    )

    const past = dayCell('10')
    expect(past.className).toContain('bg-muted')
    expect(past.className).not.toContain('bg-primary')

    const upcoming = dayCell('20')
    expect(upcoming.className).toContain('bg-success')
    expect(upcoming.className).not.toContain('bg-primary')
  })

  it('leaves cells untouched when the hook returns nothing', () => {
    render(<DatePicker mode="multiple" month={month} value={selected} dayClassName={() => undefined} />)

    expect(dayCell('10').className).toContain('bg-primary')
    expect(dayCell('21').className).not.toContain('bg-primary')
  })
})

describe('DatePicker — today', () => {
  it('hides the jump-to-today button on the current month', () => {
    render(<DatePicker />)
    expect(screen.queryByRole('button', { name: 'Go to today' })).toBeNull()
  })

  it('jumps back to the current month from another month', () => {
    const today = new Date()
    render(<DatePicker defaultMonth={new Date(today.getFullYear() - 1, 0, 1)} />)
    fireEvent.click(screen.getByRole('button', { name: 'Go to today' }))
    expect(screen.getByRole('button', { name: 'Choose month and year' }).textContent).toBe(format(today, 'MMM yyyy'))
    expect(screen.queryByRole('button', { name: 'Go to today' })).toBeNull()
  })
})
