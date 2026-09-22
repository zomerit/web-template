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

  return cn(
    'relative flex items-center rounded-lg transition-colors duration-150 min-w-0 select-none cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
    collapsed ? 'w-10 h-10 justify-center p-0 gap-0' : 'w-full justify-start gap-2.5 px-2.5 py-2',
    active ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
  )
}

/** The label beside a NavPanel row's icon — hidden by the caller while collapsed. */
export const navPanelItemLabelClass = 'text-[13px] font-medium truncate'
