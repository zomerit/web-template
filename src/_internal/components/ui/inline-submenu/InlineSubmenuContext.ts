import { createContext, type RefObject } from 'react'

export interface InlineSubmenuState {
  open: boolean
  setOpen: (open: boolean) => void
  rowId: string
  rowRef: RefObject<HTMLDivElement | null>
  choicesId: string
  choicesRef: RefObject<HTMLDivElement | null>
}

/** Set inside a submenu that opens in place (`InlineSubmenu`); null inside one beside its menu. */
export const InlineSubmenuContext = createContext<InlineSubmenuState | null>(null)
