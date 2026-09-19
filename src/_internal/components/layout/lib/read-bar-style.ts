/**
 * How the NavRibbon's compact bottom bar looks — a theme choice, read from the
 * `--nav-ribbon-style` token.
 *
 * - `flat` (default) — edge-to-edge and opaque, sitting on the bottom edge.
 * - `glass` — a floating, mostly clear pill the content scrolls underneath, the way iOS floats
 *   its tab bar.
 *
 * Like `--nav-sidebar-compact`, the two differ in *layout*, not just paint: `glass` leaves a gap
 * at the bottom edge and expects whatever is behind it to keep scrolling. So the token is read
 * once and turned into a variant, rather than consumed by a `var()` — and it is read here, not
 * in NavRibbon, because the surfaces that share the bottom edge with the bar (PageHeader's
 * compact action bar, the screen-mode Sidebar) have to lay themselves out around it.
 */
export type BarStyle = 'flat' | 'glass'

export function readBarStyle(): BarStyle {
  if (typeof window === 'undefined') return 'flat'
  const value = getComputedStyle(document.documentElement).getPropertyValue('--nav-ribbon-style').trim()
  return value === 'glass' ? 'glass' : 'flat'
}

/**
 * What the bar takes from the content, on top of the safe area (`--content-bottom-inset` adds it
 * back). The glass pill sits `max(0.5rem, safe - 1rem)` up, so it takes its 4.5rem plus that gap,
 * less the safe area it overlaps.
 */
export const BAR_HEIGHT: Record<BarStyle, string> = {
  flat: '4rem',
  glass: 'calc(4.5rem + max(0.5rem, var(--safe-bottom) - 1rem) - var(--safe-bottom))',
}
