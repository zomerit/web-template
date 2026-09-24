import type { PanelViewOptions, PanelViewProps } from '../types'

/** What a built-in view receives: the public view props plus the set's per-view options. */
export type BuiltInViewProps = PanelViewProps & { options: PanelViewOptions }

/** The heading element for a set's `headingLevel`. */
export function headingTag(level: 2 | 3 | 4): 'h2' | 'h3' | 'h4' {
  return level === 2 ? 'h2' : level === 3 ? 'h3' : 'h4'
}

/** `behavior` for a programmatic scroll: smooth only when the user has not asked for less motion. */
export function scrollBehavior(): ScrollBehavior {
  if (typeof window === 'undefined' || !window.matchMedia) return 'auto'
  return window.matchMedia('(prefers-reduced-motion: no-preference)').matches ? 'smooth' : 'auto'
}

/**
 * `forceMount` + `hidden` for a Radix content part, only when the set keeps bodies mounted.
 * Spread, never passed as `hidden={undefined}`: that would override Radix's own `hidden` on
 * inactive parts and leave them laid out.
 */
export function keepMountedProps(keepMounted: boolean, hidden: boolean): { forceMount?: true; hidden?: boolean } {
  return keepMounted ? { forceMount: true, hidden } : {}
}
