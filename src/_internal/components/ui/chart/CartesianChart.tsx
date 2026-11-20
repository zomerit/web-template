import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Flex } from '../layout/Flex'
import { Text } from '../typography/Text'
import { CHART_SLOTS, formatCompact, niceTicks, numeric, scaleLinear, seriesColor } from './chart-math'
import { ChartFrame, SeriesSwatch } from './ChartFrame'
import type { ChartBaseProps, ChartRow, ChartSeries } from './types'
import { useElementWidth } from './use-element-width'
import { kitMessages } from '@internal/lib'

export type CartesianKind = 'line' | 'area' | 'bar'

export interface CartesianChartProps extends ChartBaseProps {
  kind: CartesianKind
  /** Bars only: stack the series in one bar per category instead of grouping them side by side. */
  stacked?: boolean
}

const MARGIN = { top: 8, right: 12, bottom: 24, left: 44 }
const BAR_MAX = 24 // a bar never fills its band — the leftover is air
const GAP = 2 // surface gap between touching marks
const RADIUS = 4 // rounded data-end, square at the baseline

const s = {
  root: 'relative outline-none rounded-md focus-visible:ring-2 focus-visible:ring-ring',
  axisText: 'fill-current text-muted-foreground',
  tooltip:
    'pointer-events-none absolute top-0 z-raised min-w-32 rounded-lg border border-border bg-surface-raised px-3 py-2 shadow-overlay',
}

/** A bar's path: rounded at the data end (the top for a positive value), square at the baseline. */
function barPath(x: number, y0: number, y1: number, w: number, round: boolean): string {
  const up = y1 < y0
  const top = Math.min(y0, y1)
  const h = Math.abs(y1 - y0)
  const r = round ? Math.min(RADIUS, w / 2, h) : 0
  if (r === 0) return `M${x},${top}h${w}v${h}h${-w}Z`
  return up
    ? `M${x},${y0}V${top + r}Q${x},${top} ${x + r},${top}H${x + w - r}Q${x + w},${top} ${x + w},${top + r}V${y0}Z`
    : `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 - r}V${y0}Z`
}

function domain(data: ChartRow[], series: ChartSeries[], stacked: boolean): [number, number] {
  let min = 0
  let max = 0
  for (const row of data) {
    if (stacked) {
      let pos = 0
      let neg = 0
      for (const sr of series) {
        const v = numeric(row[sr.key]) ?? 0
        if (v >= 0) pos += v
        else neg += v
      }
      max = Math.max(max, pos)
      min = Math.min(min, neg)
    } else {
      for (const sr of series) {
        const v = numeric(row[sr.key])
        if (v === null) continue
        max = Math.max(max, v)
        min = Math.min(min, v)
      }
    }
  }
  return [min, max]
}

function Plot({
  kind,
  stacked = false,
  data,
  x,
  series,
  allSeries,
  format,
  height,
  summary,
}: {
  kind: CartesianKind
  stacked?: boolean
  data: ChartRow[]
  x: string
  series: ChartSeries[]
  allSeries: ChartSeries[]
  format: (value: number) => string
  height: number
  summary: string
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>()
  const [active, setActive] = useState<number | null>(null)

  const innerW = Math.max(width - MARGIN.left - MARGIN.right, 40)
  const innerH = Math.max(height - MARGIN.top - MARGIN.bottom, 40)
  const n = data.length
  const band = innerW / Math.max(n, 1)
  const isStacked = kind === 'bar' && stacked
  const [min, max] = domain(data, series, isStacked)
  const ticks = niceTicks(min, max)
  const y = scaleLinear(ticks[0], ticks[ticks.length - 1], MARGIN.top + innerH, MARGIN.top)
  const xAt = (i: number) => MARGIN.left + band * (i + 0.5)
  const colorOf = (sr: ChartSeries) => seriesColor(allSeries.findIndex((a) => a.key === sr.key))
  const labelEvery = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(innerW / 64))))

  const indexAt = (clientX: number, rect: DOMRect) => {
    const i = Math.floor((clientX - rect.left - MARGIN.left) / band)
    return i >= 0 && i < n ? i : null
  }
  const onPointerMove = (e: PointerEvent<SVGSVGElement>) =>
    setActive(indexAt(e.clientX, e.currentTarget.getBoundingClientRect()))
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') setActive((i) => Math.min((i ?? -1) + 1, n - 1))
    else if (e.key === 'ArrowLeft') setActive((i) => Math.max((i ?? n) - 1, 0))
    else if (e.key === 'Escape') setActive(null)
    else return
    e.preventDefault()
  }

  const bars = () => {
    const visibleCount = series.length
    const barW = isStacked
      ? Math.min(BAR_MAX, band * 0.6)
      : Math.min(BAR_MAX, (band * 0.75 - GAP * (visibleCount - 1)) / visibleCount)
    const groupW = isStacked ? barW : barW * visibleCount + GAP * (visibleCount - 1)
    return data.flatMap((row, i) => {
      const left = xAt(i) - groupW / 2
      if (!isStacked) {
        return series.map((sr, j) => {
          const v = numeric(row[sr.key])
          if (v === null) return null
          return (
            <path
              key={`${i}-${sr.key}`}
              d={barPath(left + j * (barW + GAP), y(0), y(v), barW, true)}
              style={{ fill: colorOf(sr) }}
            />
          )
        })
      }
      let pos = 0
      let neg = 0
      const lastPos = [...series].reverse().find((sr) => (numeric(row[sr.key]) ?? 0) > 0)?.key
      const lastNeg = [...series].reverse().find((sr) => (numeric(row[sr.key]) ?? 0) < 0)?.key
      return series.map((sr) => {
        const v = numeric(row[sr.key]) ?? 0
        if (v === 0) return null
        const from = v > 0 ? pos : neg
        const to = from + v
        if (v > 0) pos = to
        else neg = to
        // The surface gap between stacked segments: each segment gives up 2px at its data end.
        const y0 = y(from)
        const y1 = y(to) + (v > 0 ? GAP : -GAP) * (sr.key === (v > 0 ? lastPos : lastNeg) ? 0 : 1)
        return (
          <path
            key={`${i}-${sr.key}`}
            d={barPath(left, y0, y1, barW, sr.key === lastPos || sr.key === lastNeg)}
            style={{ fill: colorOf(sr) }}
          />
        )
      })
    })
  }

  const lines = () =>
    series.map((sr) => {
      const points = data
        .map((row, i) => ({ i, v: numeric(row[sr.key]) }))
        .filter((p): p is { i: number; v: number } => p.v !== null)
      if (points.length === 0) return null
      const d = points.map((p, k) => `${k ? 'L' : 'M'}${xAt(p.i)},${y(p.v)}`).join('')
      const last = points[points.length - 1]
      const area = kind === 'area' ? `${d}L${xAt(last.i)},${y(0)}L${xAt(points[0].i)},${y(0)}Z` : null
      return (
        <g key={sr.key}>
          {area && <path d={area} fillOpacity={0.1} style={{ fill: colorOf(sr) }} />}
          <path
            d={d}
            fill="none"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            style={{ stroke: colorOf(sr) }}
          />
          <circle
            cx={xAt(last.i)}
            cy={y(last.v)}
            r={4}

            strokeWidth={2}
            style={{ fill: colorOf(sr), stroke: 'var(--color-surface)' }}
          />
        </g>
      )
    })

  const activeRow = active !== null ? data[active] : null
  const tooltipLeft = active !== null ? Math.min(Math.max(xAt(active) + 12, 0), Math.max(width - 140, 0)) : 0

  return (
    <div
      ref={ref}
      className={s.root}
      tabIndex={0}
      role="figure"
      aria-label={`${summary} ${kitMessages().chart.readPoints}`}
      onKeyDown={onKeyDown}
      onBlur={() => setActive(null)}
    >
      <svg
        width={width}
        height={height}
        aria-hidden
        onPointerMove={onPointerMove}
        onPointerLeave={() => setActive(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={MARGIN.left}
              x2={MARGIN.left + innerW}
              y1={y(t)}
              y2={y(t)}

              strokeWidth={1}
              style={{ stroke: 'var(--color-chart-grid)' }}
            />
            <text x={MARGIN.left - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} className={s.axisText}>
              {format(t)}
            </text>
          </g>
        ))}
        {data.map((row, i) =>
          i % labelEvery === 0 ? (
            <text key={i} x={xAt(i)} y={height - 6} textAnchor="middle" fontSize={11} className={s.axisText}>
              {String(row[x] ?? '')}
            </text>
          ) : null
        )}
        {active !== null && kind === 'bar' && (
          <rect
            x={MARGIN.left + band * active}
            y={MARGIN.top}
            width={band}
            height={innerH}

            opacity={0.6}
            style={{ fill: 'var(--color-muted)' }}
          />
        )}
        {kind === 'bar' ? bars() : lines()}
        {active !== null && kind !== 'bar' && (
          <g>
            <line
              x1={xAt(active)}
              x2={xAt(active)}
              y1={MARGIN.top}
              y2={MARGIN.top + innerH}

              strokeWidth={1}
              style={{ stroke: 'var(--color-border)' }}
            />
            {series.map((sr) => {
              const v = numeric(data[active][sr.key])
              return v === null ? null : (
                <circle
                  key={sr.key}
                  cx={xAt(active)}
                  cy={y(v)}
                  r={4}

                  strokeWidth={2}
                  style={{ fill: colorOf(sr), stroke: 'var(--color-surface)' }}
                />
              )
            })}
          </g>
        )}
      </svg>

      {activeRow && (
        <div className={s.tooltip} style={{ left: tooltipLeft, top: MARGIN.top }} role="status" data-part="tooltip">
          <Flex direction="column" gap="1">
            <Text role="caption" weight="medium">
              {String(activeRow[x] ?? '')}
            </Text>
            {series.map((sr) => {
              const v = numeric(activeRow[sr.key])
              return (
                <Flex key={sr.key} align="center" gap="2" justify="between">
                  <Flex align="center" gap="1">
                    <SeriesSwatch index={allSeries.findIndex((a) => a.key === sr.key)} />
                    <Text role="caption" className="text-muted-foreground">
                      {sr.label}
                    </Text>
                  </Flex>
                  <Text role="caption" className="tabular-nums">
                    {v === null ? '—' : format(v)}
                  </Text>
                </Flex>
              )
            })}
          </Flex>
        </div>
      )}
    </div>
  )
}

/**
 * The line, area and bar charts (RFC 0132 §7): one y-axis from zero, round ticks, thin marks
 * (2px lines, ≤ 24px bars with a rounded data end and a 2px surface gap), a tooltip under the
 * pointer and on the arrow keys, a legend that toggles series, and a table view of the same rows.
 */
export function CartesianChart({
  kind,
  stacked,
  data,
  x,
  series,
  title,
  format = formatCompact,
  height = 240,
  emptyText,
  className,
}: CartesianChartProps) {
  if (series.length > CHART_SLOTS && import.meta.env?.DEV) {
    console.error(
      `Chart "${title}": ${series.length} series, but only ${CHART_SLOTS} colours — fold the rest into "Other".`
    )
  }
  const capped = series.slice(0, CHART_SLOTS)
  return (
    <ChartFrame
      data={data}
      x={x}
      series={capped}
      title={title}
      format={format}
      emptyText={emptyText}
      className={className}
    >
      {(visible, summary) => (
        <Plot
          kind={kind}
          stacked={stacked}
          data={data}
          x={x}
          series={visible}
          allSeries={capped}
          format={format}
          height={height}
          summary={summary}
        />
      )}
    </ChartFrame>
  )
}
