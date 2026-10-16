import { CartesianChart } from './CartesianChart'
import type { ChartBaseProps } from './types'

/** Change over time, or along any ordered category. */
export function LineChart(props: ChartBaseProps) {
  return <CartesianChart kind="line" {...props} />
}

/** A line with its area washed in: a running total, a volume. */
export function AreaChart(props: ChartBaseProps) {
  return <CartesianChart kind="area" {...props} />
}

/** Magnitude per category, grouped side by side — or `stacked` into one bar per category. */
export function BarChart({ stacked, ...props }: ChartBaseProps & { stacked?: boolean }) {
  return <CartesianChart kind="bar" stacked={stacked} {...props} />
}

export { DonutChart } from './DonutChart'
export { Sparkline } from './Sparkline'
export type { ChartBaseProps, ChartRow, ChartSeries } from './types'
