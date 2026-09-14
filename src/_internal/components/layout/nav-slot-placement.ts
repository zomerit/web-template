import { createContext, useContext } from 'react'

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
