import type { PanelProps } from './types'

let warned = false

/**
 * One panel of a `<PanelSet>`. It renders nothing itself: the set reads its props, so it only
 * works as a direct child of `<PanelSet>` (arrays and fragments are fine; a wrapper component is
 * not — use `hidden` instead).
 */
export function Panel(_props: PanelProps): null {
  if (import.meta.env.DEV && !warned) {
    warned = true
    console.warn('<Panel> only works as a direct child of <PanelSet>')
  }
  return null
}
