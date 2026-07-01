import type { Responsive } from './types'
import type { ResponsiveMap } from './maps'

/**
 * Turns a `Responsive<T>` prop value into the right set of base + breakpoint-
 * prefixed Tailwind classes via a literal lookup map (RFC 0020 §6). Never builds
 * a class through string interpolation — every class returned is one already
 * written verbatim in `maps.ts`.
 */
export function resolveResponsive<T extends string>(value: Responsive<T> | undefined, map: ResponsiveMap<T>): string {
  if (value === undefined) return ''
  if (typeof value === 'object') {
    const classes: string[] = []
    if (value.initial !== undefined) classes.push(map.base[value.initial])
    if (value.sm !== undefined) classes.push(map.sm[value.sm])
    if (value.md !== undefined) classes.push(map.md[value.md])
    if (value.lg !== undefined) classes.push(map.lg[value.lg])
    if (value.xl !== undefined) classes.push(map.xl[value.xl])
    return classes.join(' ')
  }
  return map.base[value]
}

/** Same shape as `resolveResponsive`, for the boolean `grow`/`shrink` hints (single-key maps). */
export function resolveBooleanResponsive(
  value: Responsive<boolean> | undefined,
  matchValue: boolean,
  map: {
    base: Record<string, string>
    sm: Record<string, string>
    md: Record<string, string>
    lg: Record<string, string>
    xl: Record<string, string>
  }
): string {
  if (value === undefined) return ''
  const key = String(matchValue)
  if (typeof value === 'object') {
    const classes: string[] = []
    if (value.initial === matchValue) classes.push(map.base[key])
    if (value.sm === matchValue) classes.push(map.sm[key])
    if (value.md === matchValue) classes.push(map.md[key])
    if (value.lg === matchValue) classes.push(map.lg[key])
    if (value.xl === matchValue) classes.push(map.xl[key])
    return classes.join(' ')
  }
  return value === matchValue ? map.base[key] : ''
}
