import { createContext, useContext } from 'react'

type Side = 'top' | 'right' | 'bottom' | 'left'

/**
 * True inside a surface that fills the width there is (a phone's NavDrawer). A popover or menu that
 * asks to open beside its trigger opens above it there: Radix only ever flips to the opposite side,
 * which has no room either, so most of it would end up past the edge of the screen.
 */
export const NoRoomBesideContext = createContext(false)

/** The side to ask Radix for. */
export function usePopperSide(side: Side | undefined): Side | undefined {
  const noRoomBeside = useContext(NoRoomBesideContext)
  return noRoomBeside && (side === 'left' || side === 'right') ? 'top' : side
}
