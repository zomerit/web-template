import { numeric, scaleLinear } from './chart-math'
import { useElementWidth } from './use-element-width'

export interface SparklineProps {
  /** The values, oldest first. */
  values: (number | null)[]
  /** What it shows — its accessible name ("Revenue, last 12 weeks"). */
  title: string
  height?: number
  className?: string
}

/**
 * A trend line for a stat tile (RFC 0132 §7): 2px, no axes, the latest point marked. It sits beside
 * the tile's number, which carries the value — so it has no tooltip of its own.
 */
export function Sparkline({ values, title, height = 32, className }: SparklineProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>(120)
  const points = values.map((v, i) => ({ i, v: numeric(v) })).filter((p): p is { i: number; v: number } => p.v !== null)
  const vs = points.map((p) => p.v)
  const min = Math.min(...vs)
  const max = Math.max(...vs)
  const x = scaleLinear(0, Math.max(values.length - 1, 1), 4, width - 4)
  const y = scaleLinear(min, max === min ? min + 1 : max, height - 4, 4)
  const d = points.map((p, k) => `${k ? 'L' : 'M'}${x(p.i)},${y(p.v)}`).join('')
  const last = points[points.length - 1]

  return (
    <div ref={ref} className={className} data-component="Sparkline">
      <svg width={width} height={height} role="img" aria-label={title}>
        {points.length > 1 && (
          <path
            d={d}
            fill="none"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            style={{ stroke: 'var(--color-chart-1)' }}
          />
        )}
        {last && <circle cx={x(last.i)} cy={y(last.v)} r={3} style={{ fill: 'var(--color-chart-1)' }} />}
      </svg>
    </div>
  )
}
