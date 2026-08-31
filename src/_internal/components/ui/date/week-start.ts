import type { WeekStart } from './types'

/** Used when the platform exposes no locale week data (older browsers, non-browser hosts). */
const FALLBACK: WeekStart = 1

let override: WeekStart | null = null
let cached: WeekStart | undefined

/**
 * First day of the week for a BCP 47 locale, in date-fns numbering (0 = Sunday).
 * Falls back to Monday (ISO 8601) when `Intl.Locale` exposes no week data.
 */
export function weekStartForLocale(locale: string): WeekStart {
  try {
    const parsed = new Intl.Locale(locale) as Intl.Locale & {
      getWeekInfo?: () => { firstDay?: number }
      weekInfo?: { firstDay?: number }
    }
    // `getWeekInfo()` is the standard form; older Chrome only has the `weekInfo` accessor.
    const firstDay = (parsed.getWeekInfo?.() ?? parsed.weekInfo)?.firstDay
    if (typeof firstDay !== 'number') return FALLBACK
    // Intl counts 1 = Monday … 7 = Sunday; date-fns counts 0 = Sunday … 6 = Saturday.
    return (firstDay % 7) as WeekStart
  } catch {
    return FALLBACK
  }
}

/**
 * Week start every date component defaults to: the project override if one was
 * set, otherwise derived from the browser locale and memoised.
 */
export function defaultWeekStart(): WeekStart {
  if (override !== null) return override
  if (cached === undefined) {
    cached = typeof navigator === 'undefined' ? FALLBACK : weekStartForLocale(navigator.language)
  }
  return cached
}

/**
 * Pin the app-wide week start, ignoring the locale — call once from `core/`
 * before the first render. Pass `null` to go back to locale detection.
 */
export function setDefaultWeekStart(value: WeekStart | null): void {
  override = value
  cached = undefined
}
