import { useState } from 'react'
import { Flex } from '../layout/Flex'
import { Text } from '../typography/Text'
import { foldSlices, formatCompact, seriesColor } from './chart-math'
import { ChartFrame } from './ChartFrame'
import type { ChartRow } from './types'
import { kitMessages } from '@internal/lib'

export interface DonutChartProps {
  /** One row per slice: its label under `x`, its value under `value`. */
  data: ChartRow[]
  x: string
  value: string
  title: string
  format?: (value: number) => string
  /** Diameter in px (default 200). */
  size?: number
  emptyText?: string
  className?: string
}

const GAP = 2

function arc(cx: number, cy: number, r: number, inner: number, a0: number, a1: number): string {
  const p = (radius: number, a: number) => `${cx + radius * Math.sin(a)},${cy - radius * Math.cos(a)}`
  const large = a1 - a0 > Math.PI ? 1 : 0
  return `M${p(r, a0)}A${r},${r} 0 ${large} 1 ${p(r, a1)}L${p(inner, a1)}A${inner},${inner} 0 ${large} 0 ${p(inner, a0)}Z`
}

/**
 * A part-of-a-whole ring (RFC 0132 §7): at most six slices (the rest fold into "Other"), a 2px
 * surface gap between them, the total in the middle, and a legend — identity is never colour alone.
 */
export function DonutChart({
  data,
  x,
  value,
  title,
  format = formatCompact,
  size = 200,
  emptyText,
  className,
}: DonutChartProps) {
  const [active, setActive] = useState<number | null>(null)
  const slices = foldSlices(data, x, value)
  const rows = slices.map((sl) => ({ [x]: sl.label, [value]: sl.value }))
  const total = slices.reduce((sum, sl) => sum + sl.value, 0)
  const r = size / 2
  const inner = r * 0.62
  // Where each slice starts, as a fraction of the turn.
  const starts = slices.map((_, i) => slices.slice(0, i).reduce((sum, sl) => sum + sl.value, 0) / total)

  return (
    <ChartFrame
      data={rows}
      x={x}
      series={[{ key: value, label: title }]}
      title={title}
      format={format}
      emptyText={emptyText}
      className={className}
    >
      {(_visible, summary) => (
        <Flex direction={{ initial: 'column', sm: 'row' }} align="center" gap="4">
          <svg width={size} height={size} role="img" aria-label={summary} onPointerLeave={() => setActive(null)}>
            {slices.map((sl, i) => {
              const sweep = (sl.value / total) * Math.PI * 2
              const a0 = starts[i] * Math.PI * 2
              const gap = slices.length > 1 ? GAP / r : 0
              const d =
                slices.length === 1
                  ? arc(r, r, r, inner, 0, Math.PI * 2 - 0.0001)
                  : arc(r, r, r - (active === i ? 0 : 2), inner, a0 + gap / 2, a0 + sweep - gap / 2)
              return <path key={sl.label} d={d} style={{ fill: seriesColor(i) }} onPointerEnter={() => setActive(i)} />
            })}
            <text
              x={r}
              y={r}
              textAnchor="middle"
              dy="0.32em"
              fontSize={18}
              fontWeight={600}
              className="fill-current text-foreground"
            >
              {active === null ? format(total) : format(slices[active].value)}
            </text>
          </svg>
          <Flex direction="column" gap="1" role="list" aria-label={kitMessages().chart.slices(title)}>
            {slices.map((sl, i) => (
              <Flex key={sl.label} align="center" gap="2" role="listitem">
                <span
                  aria-hidden
                  className="inline-block h-2.5 w-2.5 rounded-sm"
                  style={{ background: seriesColor(i) }}
                />
                <Text role="caption" className="text-muted-foreground">
                  {sl.label}
                </Text>
                <Text role="caption" className="tabular-nums">
                  {format(sl.value)} · {Math.round((sl.value / total) * 100)}%
                </Text>
              </Flex>
            ))}
          </Flex>
        </Flex>
      )}
    </ChartFrame>
  )
}
