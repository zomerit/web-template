import { useLayoutEffect } from 'react'
import { useLayout } from './LayoutContext'

/**
 * Claim the status-bar band — the `--safe-top` inset — for this piece of chrome while `active`.
 *
 * `Layout` reserves that inset as padding by default, which is what makes the band a flat strip:
 * nothing can scroll under it, and nothing can blur through it. A translucent header therefore
 * stops dead at a solid plate the moment anything coloured scrolls beneath it, because the plate
 * has nothing behind it to pick up — no fill colour can close that seam, since the header's own
 * colour is whatever is passing under it at the time.
 *
 * Chrome that spans the full width at compact size — a `PageHeader`, a screen-mode
 * `SidebarHeader` — closes it by running its own material to the top edge the way a native
 * navigation bar does. It claims the band here, `Layout` stops reserving it, and the claimer pads
 * itself by `--safe-top` instead so its title still clears the clock.
 *
 * Compact only. At regular width the band sits over the nav rail and the sidebar column as well,
 * and no single piece of chrome spans it — there `Layout` keeps the inset and `--safe-top-fill`
 * paints it.
 *
 * Paint and scroll only, either way: the OS draws the clock and the battery over this band and
 * reserves the tap there, so nothing readable or tappable may come to rest in it.
 */
export function useSafeTopBand(active: boolean): void {
  const { setSafeTopClaims } = useLayout()

  // Layout effect, not an effect: the claim and the padding that depends on it have to land in
  // the same commit, or the band is briefly padded twice (or not at all) before paint.
  useLayoutEffect(() => {
    if (!active) return
    setSafeTopClaims((n) => n + 1)
    return () => setSafeTopClaims((n) => n - 1)
  }, [active, setSafeTopClaims])
}
