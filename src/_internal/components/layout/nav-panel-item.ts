import { cn } from '@internal/lib'

/**
 * The geometry and colours of one row in the NavPanel (sidebar nav mode).
 *
 * Exported because the panel's bottom region is app-owned — the account menu, a
 * notifications trigger, whatever an app puts in `bottomSlot` — and those rows have to read as
 * the same kind of thing as the nav links above them. Apps pass this to the `triggerClassName`
 * of whatever primitive they render there instead of re-typing the classes.
 *
 * `collapsed` swaps the labelled row for a centred icon square, so the collapsed rail is a
 * single column of evenly spaced glyphs rather than left-clipped labelled rows.
 */
export function navPanelItemClass(options: { active?: boolean; collapsed?: boolean } = {}): string {
  const { active = false, collapsed = false } = options

  // The same row as the kit's `Tree`, so a nav panel and a tree beside it read as one list.
  return cn(
    'relative flex items-center rounded-md transition-colors duration-fast min-w-0 select-none cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
    // The spacing is a variable because on a phone the foot rows move into the NavDrawer, whose
    // links are larger: it sets these, and the rows line up with the links there too.
    collapsed
      ? 'w-10 h-10 justify-center p-0 gap-0'
      : 'w-full justify-start gap-[var(--nav-row-gap,0.5rem)] px-[var(--nav-row-px,0.5rem)] py-[var(--nav-row-py,0.5rem)]',
    active
      ? 'bg-primary-subtle text-primary-subtle-foreground'
      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
  )
}

/** The label beside a NavPanel row's icon — hidden by the caller while collapsed. */
export const navPanelItemLabelClass = 'text-base font-normal text-foreground truncate'

/** The icon size of a NavPanel row — for an app's own foot rows too. */
export const navPanelItemIconSize = 'md'
