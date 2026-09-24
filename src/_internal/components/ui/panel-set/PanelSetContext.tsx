import { createContext, use } from 'react'
import type { PanelSetModel } from './types'

export const PanelSetContext = createContext<PanelSetModel | null>(null)

/** The nearest `<PanelSet>`'s model — e.g. a "Continue" button inside a wizard step calling `next()`. */
export function usePanelSet(): PanelSetModel {
  const model = use(PanelSetContext)
  if (!model) throw new Error('usePanelSet() must be called inside a <PanelSet>')
  return model
}
