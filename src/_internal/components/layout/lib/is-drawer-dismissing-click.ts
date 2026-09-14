/** Elements whose activation picks something — a link, a row, an option. */
const ACTIVATABLE =
  'a[href], button, [role="button"], [role="link"], [role="option"], [role="treeitem"], [role="menuitem"]'

/** Controls that edit or disclose in place, so the user is still working inside the sidebar. */
const STAYS_OPEN =
  'input, textarea, select, label, [contenteditable="true"], [aria-haspopup]:not([aria-haspopup="false"]), [aria-expanded], [aria-disabled="true"], :disabled, [data-drawer-keep-open]'

/**
 * Whether a click inside the contextual Sidebar, while it is shown in the compact NavDrawer,
 * should close the drawer (so the result of the pick — usually a detail in Main — is visible).
 *
 * Closes when the click activates an item: a link, a button, or a row with an item role.
 * Stays open for editing and disclosure controls (search box, tree expander, menu trigger),
 * anything marked `data-drawer-keep-open`, and clicks that land on no item at all. `boundary`
 * is the sidebar body; nothing outside it is considered.
 */
export function isDrawerDismissingClick(target: EventTarget | null, boundary: Element): boolean {
  if (!(target instanceof Element) || !boundary.contains(target)) return false

  const item = target.closest(ACTIVATABLE)
  if (!item || !boundary.contains(item)) return false

  // Walk from the click target up to the boundary: a keep-open control anywhere on the path wins,
  // so a chevron button inside a row keeps the drawer, while the row itself closes it.
  for (let el: Element | null = target; el && el !== boundary; el = el.parentElement) {
    if (el.matches(STAYS_OPEN)) return false
  }
  return true
}
