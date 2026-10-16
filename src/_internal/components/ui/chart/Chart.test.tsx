import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { BarChart, DonutChart, LineChart, Sparkline } from './Chart'

const DATA = [
  { month: 'Jan', revenue: 1200, costs: 800 },
  { month: 'Feb', revenue: 1500, costs: 900 },
  { month: 'Mar', revenue: null, costs: 950 },
]
const SERIES = [
  { key: 'revenue', label: 'Revenue' },
  { key: 'costs', label: 'Costs' },
]

describe('LineChart', () => {
  it('names the plot and offers a legend toggle per series', () => {
    render(<LineChart data={DATA} x="month" series={SERIES} title="Revenue and costs" />)
    expect(
      screen.getByRole('figure', { name: /Revenue and costs: 2 series \(Revenue, Costs\) over 3 points/ })
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Revenue' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('hides a series from the legend, but never the last one', async () => {
    render(<LineChart data={DATA} x="month" series={SERIES} title="Money" />)
    await userEvent.click(screen.getByRole('button', { name: 'Revenue' }))
    expect(screen.getByRole('button', { name: 'Revenue' }).getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByRole('figure', { name: /Money: Costs over 3 points/ })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Costs' }))
    expect(screen.getByRole('button', { name: 'Costs' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('shows the same values as a table', async () => {
    render(<LineChart data={DATA} x="month" series={SERIES} title="Money" format={(v) => `$${v}`} />)
    await userEvent.click(screen.getByRole('button', { name: 'Show as table' }))
    const table = screen.getByRole('table')
    expect(table.textContent).toContain('$1500')
    expect(screen.getAllByRole('rowheader').map((c) => c.textContent)).toEqual(['Jan', 'Feb', 'Mar'])
    // An empty value reads as a dash, not as zero.
    expect(table.textContent).toContain('—')
  })

  it('reads each point with the arrow keys', () => {
    render(<LineChart data={DATA} x="month" series={SERIES} title="Money" format={(v) => `$${v}`} />)
    const figure = screen.getByRole('figure')
    fireEvent.keyDown(figure, { key: 'ArrowRight' })
    expect(screen.getByRole('status').textContent).toContain('Jan')
    fireEvent.keyDown(figure, { key: 'ArrowRight' })
    expect(screen.getByRole('status').textContent).toContain('$1500')
    fireEvent.keyDown(figure, { key: 'Escape' })
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('shows the empty state when nothing has a value', () => {
    render(
      <LineChart
        data={[{ month: 'Jan', revenue: null }]}
        x="month"
        series={SERIES}
        title="Money"
        emptyText="No sales yet."
      />
    )
    expect(screen.getByText('No sales yet.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Show as table' })).toBeNull()
  })
})

describe('BarChart', () => {
  it('draws one bar per value, grouped or stacked', () => {
    const { container, rerender } = render(<BarChart data={DATA} x="month" series={SERIES} title="Money" />)
    expect(container.querySelectorAll('svg path')).toHaveLength(5)
    rerender(<BarChart data={DATA} x="month" series={SERIES} title="Money" stacked />)
    expect(container.querySelectorAll('svg path')).toHaveLength(5)
  })
})

describe('DonutChart', () => {
  it('lists every slice with its share, so identity is never colour alone', () => {
    render(
      <DonutChart
        data={[
          { stage: 'Won', n: 3 },
          { stage: 'Lost', n: 1 },
        ]}
        x="stage"
        value="n"
        title="Deals by outcome"
      />
    )
    expect(screen.getByRole('list', { name: 'Deals by outcome — slices' }).textContent).toContain('75%')
    expect(screen.getByRole('img', { name: /Deals by outcome/ })).toBeTruthy()
  })
})

describe('Sparkline', () => {
  it('is an image named by its title', () => {
    render(<Sparkline values={[1, 3, 2, 5]} title="Revenue, last 4 weeks" />)
    expect(screen.getByRole('img', { name: 'Revenue, last 4 weeks' })).toBeTruthy()
  })
})
