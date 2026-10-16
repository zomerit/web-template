import type { ChartRow } from './types'

/** Six categorical slots (RFC 0132 §7): series past the sixth are refused, never re-coloured. */
export const CHART_SLOTS = 6

export function seriesColor(index: number): string {
  return `var(--color-chart-${Math.min(index, CHART_SLOTS - 1) + 1})`
}

const compact = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 })
export const formatCompact = (value: number) => compact.format(value)

/** A "nice" step (1, 2, 2.5 or 5 × 10ⁿ) so axis ticks land on round numbers. */
function niceStep(span: number, count: number): number {
  const raw = span / Math.max(count, 1)
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const residual = raw / magnitude
  const nice = residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 2.5 ? 2.5 : residual <= 5 ? 5 : 10
  return nice * magnitude
}

/**
 * Round axis ticks covering [min, max], always including 0 so bars grow from one baseline.
 * About `count` ticks; an all-zero domain still gets a usable 0–1 axis.
 */
export function niceTicks(min: number, max: number, count = 4): number[] {
  const lo = Math.min(0, min)
  const hi = Math.max(0, max)
  if (lo === hi) return [0, 1]
  const step = niceStep(hi - lo, count)
  const start = Math.floor(lo / step) * step
  const end = Math.ceil(hi / step) * step
  const ticks: number[] = []
  for (let v = start; v <= end + step / 2; v += step) ticks.push(Math.round(v / step) * step)
  return ticks
}

/** Maps a value in [d0, d1] onto [r0, r1]. */
export function scaleLinear(d0: number, d1: number, r0: number, r1: number) {
  const span = d1 - d0 || 1
  return (value: number) => r0 + ((value - d0) / span) * (r1 - r0)
}

export function numeric(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** The accessible summary a screen reader hears for the plot. */
export function chartSummary(title: string, rows: number, series: { label: string }[]): string {
  const names = series.map((s) => s.label).join(', ')
  return `${title}: ${series.length === 1 ? names : `${series.length} series (${names})`} over ${rows} ${rows === 1 ? 'point' : 'points'}. Use Show as table for the values.`
}

/** Slices past the sixth fold into one "Other" — a seventh colour would be a generated hue. */
export function foldSlices(data: ChartRow[], x: string, value: string): { label: string; value: number }[] {
  const slices = data
    .map((row) => ({ label: String(row[x] ?? ''), value: numeric(row[value]) ?? 0 }))
    .filter((sl) => sl.value > 0)
  if (slices.length <= CHART_SLOTS) return slices
  const kept = [...slices].sort((a, b) => b.value - a.value).slice(0, CHART_SLOTS - 1)
  const other = slices.filter((sl) => !kept.includes(sl)).reduce((sum, sl) => sum + sl.value, 0)
  return [...slices.filter((sl) => kept.includes(sl)), { label: 'Other', value: other }]
}
