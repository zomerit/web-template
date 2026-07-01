import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { useAsideContent, useLayout } from './LayoutContext'

/**
 * Declares "this is an inspector". At regular width it renders as the pinned/
 * overlay aside; at compact width the aside layer presents it as a sheet (§4).
 * Thin wrapper over useAsideContent — the adaptive behaviour lives in Aside.
 *
 * No `open` prop: presence *is* the control. Gate with a conditional render so
 * the hook mounts/unmounts correctly:
 *   {selected && <Inspector title="Details">{detail}</Inspector>}
 */
export function Inspector({ title, children }: { title?: string; children: ReactNode }) {
  const { setAsideTitle } = useLayout()
  useAsideContent(children) // always injects + opens on mount, closes on unmount
  useEffect(() => {
    setAsideTitle(title ?? null)
    return () => setAsideTitle(null)
  }, [title, setAsideTitle])
  return null
}
