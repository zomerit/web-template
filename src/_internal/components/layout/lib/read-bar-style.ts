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
 * How far the glass pill's bottom edge sits above the screen edge. Just inside the home-indicator
 * band, the way iOS floats its own tab bar: 26px on a phone with a 34px inset, so the pill
 * overlaps the band a little but leaves clear air above the indicator — at 10px it crowded the
 * edge. Never under 1rem — in a browser tab the inset is 0 and the pill would hug the edge. NavRibbon's
 * `bottom-[…]` class spells out the same expression (Tailwind needs the literal) — keep in step.
 */
export const GLASS_BAR_OFFSET = 'max(1rem, var(--safe-bottom) - 0.5rem)'

/**
 * What the bar takes from the content, on top of the safe area (`--content-bottom-inset` adds it
 * back). The glass pill sits `GLASS_BAR_OFFSET` up, so it takes its 4rem plus that gap, less
 * the safe area it overlaps.
 */
export const BAR_HEIGHT: Record<BarStyle, string> = {
  flat: '4rem',
  glass: `calc(4rem + ${GLASS_BAR_OFFSET} - var(--safe-bottom))`,
}

/**
 * What PageHeader's compact action bar takes from the content, on top of `--content-bottom-inset`
 * (`--bottom-action-bar-height`). `flat` is a plate on the nav bar: 0.75rem padding either side of
 * its 2.75rem buttons. `glass` floats 0.5rem above the pill. PageHeader publishes it only while
 * the bar is on screen, so a page without primary actions reserves nothing for it.
 */
export const ACTION_BAR_HEIGHT: Record<BarStyle, string> = {
  flat: '4.25rem',
  glass: '3.25rem',
}
