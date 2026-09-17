import { locale } from './locale'

/** The words for a counted unit: `{ one: 'credit', other: 'credits', short: 'cr' }`. */
export type QuantityUnit = { one: string; other: string; short?: string }

/**
 * "1 credit" · "7 credits" · "1,240 credits" · "1,240 cr" · "1,240" — locale-aware number
 * grouping with the unit's singular or plural word. `unit: 'short'` falls back to the plural
 * when the unit has no short form. Formatting only; no conversion.
 */
export function formatQuantity(value: number, unit: QuantityUnit, opts?: { unit?: 'short' | 'long' | 'none' }): string {
  const formatted = new Intl.NumberFormat(locale).format(value)
  const style = opts?.unit ?? 'long'
  if (style === 'none') return formatted
  if (style === 'short') return `${formatted} ${unit.short ?? unit.other}`
  return `${formatted} ${value === 1 ? unit.one : unit.other}`
}
