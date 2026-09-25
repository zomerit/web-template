import { createContext, useContext } from 'react'
import type { NavItem } from './types'

/**
 * Where an app-provided nav slot (the `userSlot` account menu) is being rendered. The compact
 * bottom bar gives the slot a full, equal-width cell and expects it to look like the nav items
 * beside it — icon over a label — so kit components such as UserMenu read this to match.
 */
export type NavSlotPlacement = 'default' | 'bottom-bar'

export const NavSlotPlacementContext = createContext<NavSlotPlacement>('default')

export function useNavSlotPlacement(): NavSlotPlacement {
  return useContext(NavSlotPlacementContext)
}

/**
 * Nav items that didn't fit the compact bottom bar (RFC 0030 §4.1). NavRibbon provides them to
 * its `userSlot` so UserMenu folds them into its dropdown on its own — an app that passes a plain
 * `<UserMenu>` node (not the render-prop form) still gets the overflow instead of losing it.
 */
export const NavOverflowContext = createContext<NavItem[]>([])

export function useNavOverflow(): NavItem[] {
  return useContext(NavOverflowContext)
}
