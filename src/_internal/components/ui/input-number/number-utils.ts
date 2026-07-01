import { locale } from '@internal/lib'

const INTL_LOCALE: Record<string, string> = { en: 'en-US', nl: 'nl-NL' }

function resolvedLocale(): string {
  return INTL_LOCALE[locale] ?? 'en-US'
}

function separators(): { group: string; decimal: string } {
  const parts = new Intl.NumberFormat(resolvedLocale()).formatToParts(12345.6)
  const group = parts.find((p) => p.type === 'group')?.value ?? ','
  const decimal = parts.find((p) => p.type === 'decimal')?.value ?? '.'
  return { group, decimal }
}

/**
 * Parses raw input text into a number using the app locale's grouping/decimal
 * separators. Returns `null` for an empty or incomplete/invalid value — it never
 * returns `NaN` (RFC 0019 §2).
 */
export function parseLocaleNumber(text: string, float: boolean): number | null {
  const trimmed = text.trim()
  if (trimmed === '') return null
  const { group, decimal } = separators()
  let normalized = trimmed.split(group).join('')
  if (float) normalized = normalized.split(decimal).join('.')
  if (!float && normalized.includes(decimal)) return null
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return null
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : null
}

/** Formats a committed number for display, with grouping and a fixed `precision` when float. */
export function formatLocaleNumber(value: number, float: boolean, precision: number): string {
  return new Intl.NumberFormat(resolvedLocale(), {
    useGrouping: true,
    minimumFractionDigits: float ? precision : 0,
    maximumFractionDigits: float ? precision : 0,
  }).format(value)
}

/** Clamps to `[min, max]` and rounds to `precision` (float) or to an integer. */
export function clampAndRound(
  value: number,
  min: number | undefined,
  max: number | undefined,
  float: boolean,
  precision: number
): number {
  let next = value
  if (min !== undefined) next = Math.max(min, next)
  if (max !== undefined) next = Math.min(max, next)
  if (float) {
    const factor = 10 ** precision
    next = Math.round(next * factor) / factor
  } else {
    next = Math.round(next)
  }
  return next
}

/** Characters allowed while typing, given the current mode — used to reject `e`/`+` exponent input etc. */
export function isAllowedNumberChar(char: string, float: boolean, allowNegative: boolean): boolean {
  const { group, decimal } = separators()
  if (/\d/.test(char)) return true
  if (char === group) return true
  if (float && char === decimal) return true
  if (allowNegative && char === '-') return true
  return false
}
