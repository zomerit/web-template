import { locale } from './locale'

/** "1 point" · "7 points" · "1,240 points" · "1,240" — locale-aware. Formatting only, never converts USD. */
export function formatPoints(points: number, opts?: { unit?: 'short' | 'long' | 'none' }): string {
  const formatted = new Intl.NumberFormat(locale).format(points)
  const unit = opts?.unit ?? 'long'
  if (unit === 'none') return formatted
  if (unit === 'short') return `${formatted} pts`
  return `${formatted} point${points === 1 ? '' : 's'}`
}
