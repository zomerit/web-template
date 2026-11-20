import { cn, kitMessages } from '@internal/lib'
import { useState, type ReactNode } from 'react'
import { Button } from '../Button'
import { Flex } from '../layout/Flex'
import * as Table from '../table/Table'
import { Text } from '../typography/Text'
import { chartSummary, formatCompact, numeric, seriesColor } from './chart-math'
import type { ChartRow, ChartSeries } from './types'

const s = {
  swatch: 'inline-block h-2.5 w-2.5 shrink-0 rounded-sm',
  legendItem: (off: boolean) =>
    cn(
      'inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs text-muted-foreground hover:bg-muted',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11',
      off && 'opacity-50 line-through'
    ),
}

type FrameProps = {
  data: ChartRow[]
  x: string
  series: ChartSeries[]
  title: string
  format?: (value: number) => string
  emptyText?: string
  className?: string
  /** Legend toggles: plots draw only the series still visible. `summary` is the plot's accessible name. */
  children: (visible: ChartSeries[], summary: string) => ReactNode
}

/** A colour key beside text — the text stays in a text token, never the series colour. */
export function SeriesSwatch({ index }: { index: number }) {
  return <span aria-hidden className={s.swatch} style={{ background: seriesColor(index) }} />
}

/**
 * What every chart shares: an accessible name, the legend (for two or more series, each a toggle),
 * the **Show as table** view of the same rows, and the empty state.
 */
export function ChartFrame({
  data,
  x,
  series,
  title,
  format = formatCompact,
  emptyText,
  className,
  children,
}: FrameProps) {
  const [hidden, setHidden] = useState<string[]>([])
  const [asTable, setAsTable] = useState(false)
  const empty = data.length === 0 || data.every((row) => series.every((sr) => numeric(row[sr.key]) === null))
  const visible = series.filter((sr) => !hidden.includes(sr.key))
  const toggle = (key: string) =>
    setHidden((h) => (h.includes(key) ? h.filter((k) => k !== key) : visible.length > 1 ? [...h, key] : h))

  return (
    <Flex direction="column" gap="2" className={className} data-component="Chart">
      {series.length > 1 && !empty && (
        <Flex gap="1" wrap="wrap" data-part="legend" role="group" aria-label={kitMessages().chart.series(title)}>
          {series.map((sr, i) => (
            <button
              key={sr.key}
              type="button"
              aria-pressed={!hidden.includes(sr.key)}
              className={s.legendItem(hidden.includes(sr.key))}
              onClick={() => toggle(sr.key)}
            >
              <SeriesSwatch index={i} />
              {sr.label}
            </button>
          ))}
        </Flex>
      )}

      {empty ? (
        <Flex align="center" justify="center" className="min-h-24 rounded-lg bg-surface-sunken" data-part="empty">
          <Text role="caption" className="text-muted-foreground">
            {emptyText ?? kitMessages().chart.noData}
          </Text>
        </Flex>
      ) : asTable ? (
        <Table.Root size="sm" data-part="table">
          <caption className="sr-only">{title}</caption>
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeaderCell>{x}</Table.ColumnHeaderCell>
              {series.map((sr) => (
                <Table.ColumnHeaderCell key={sr.key} className="text-end">
                  {sr.label}
                </Table.ColumnHeaderCell>
              ))}
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {data.map((row, i) => (
              <Table.Row key={i}>
                <Table.RowHeaderCell>{String(row[x] ?? '')}</Table.RowHeaderCell>
                {series.map((sr) => {
                  const v = numeric(row[sr.key])
                  return (
                    <Table.Cell key={sr.key} className="text-end tabular-nums">
                      {v === null ? '—' : format(v)}
                    </Table.Cell>
                  )
                })}
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
      ) : (
        <div data-part="plot" dir="ltr">
          {children(visible, chartSummary(title, data.length, visible))}
        </div>
      )}

      {!empty && (
        <Flex justify="end" data-part="toggle">
          <Button variant="ghost" size="sm" aria-pressed={asTable} onClick={() => setAsTable((v) => !v)}>
            {asTable ? kitMessages().chart.showAsChart : kitMessages().chart.showAsTable}
          </Button>
        </Flex>
      )}
    </Flex>
  )
}
