/** One row of chart data: the category (`x`) and one numeric value per series key. */
export type ChartRow = Record<string, string | number | null | undefined>

/** A plotted series. Colour comes from its position: series 1 → `--color-chart-1`, never cycled. */
export type ChartSeries = { key: string; label: string }

export interface ChartBaseProps {
  /** Rows in display order. */
  data: ChartRow[]
  /** The key holding each row's category label (a date, a month, a name). */
  x: string
  /** Up to six series; more fold into "Other" or small multiples — they are never re-coloured. */
  series: ChartSeries[]
  /** What the chart shows, in a few words — its accessible name and the table's caption. */
  title: string
  /** Formats values on the axis, in the tooltip and in the table. Defaults to compact numbers. */
  format?: (value: number) => string
  /** Plot height in px (default 240). The width follows the container. */
  height?: number
  /** Shown instead of the plot when every value is empty. */
  emptyText?: string
  className?: string
}
