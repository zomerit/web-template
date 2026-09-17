/**
 * How the contextual Sidebar presents itself at compact width — a theme choice, read from the
 * `--nav-sidebar-compact` token.
 *
 * - `drawer` (default) — slides over Main with a scrim; tapping outside dismisses it.
 * - `screen` — takes the whole content region, the way a list/detail stack does on a phone:
 *   the Sidebar *is* the page until the user picks something or goes back.
 *
 * Like `--nav-ribbon-style`, the two differ in layout rather than paint, so the token is read
 * once and turned into a variant instead of being consumed by a `var()`.
 */
export type SidebarCompact = 'drawer' | 'screen'

export function readSidebarCompact(): SidebarCompact {
  if (typeof window === 'undefined') return 'drawer'
  const value = getComputedStyle(document.documentElement).getPropertyValue('--nav-sidebar-compact').trim()
  return value === 'screen' ? 'screen' : 'drawer'
}
