import { cn } from '@internal/lib'
import { type MouseEvent, type ReactNode, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { ScrollArea } from '../ui'
import { useLayout } from './LayoutContext'
import { isDrawerDismissingClick } from './lib'
import { SidebarHeader } from './SidebarHeader'
import type { HeaderAction } from './types'

const s = {
  inner: (flush: boolean) => cn('flex flex-col gap-0.5', !flush && 'p-2'),
}

interface SidebarProps {
  title?: string
  actions?: HeaderAction[]
  /** Rendered before the title in the sidebar header (e.g. a back button). */
  leading?: ReactNode
  children: ReactNode
  scrollable?: boolean
  /** Remove the default padding around the sidebar body for full-width content. */
  flush?: boolean
}

export function Sidebar({ title, actions, leading, children, scrollable = true, flush = false }: SidebarProps) {
  const { sidebarPortalTarget, setHideSidebar, isNavDrawerOpen, setNavDrawerOpen } = useLayout()

  useEffect(() => {
    setHideSidebar(false)
    return () => setHideSidebar(true)
  }, [setHideSidebar])

  // At compact width the sidebar lives in the NavDrawer, covering Main. Picking an item (a topic,
  // a file, a row) is a request to see it, so close the drawer. A React handler on purpose: it
  // follows the React tree through the portal and honours stopPropagation from row-internal
  // controls (a row's ⋯ menu button). See isDrawerDismissingClick for what counts as a pick.
  const onBodyClick = (e: MouseEvent<HTMLDivElement>) => {
    if (!isNavDrawerOpen || e.defaultPrevented) return
    if (isDrawerDismissingClick(e.target, e.currentTarget)) setNavDrawerOpen(false)
  }

  if (!sidebarPortalTarget) return null

  return createPortal(
    <>
      <SidebarHeader title={title ?? ''} actions={actions} leading={leading} />
      {scrollable ? (
        <ScrollArea fit data-component="Sidebar">
          <div className={s.inner(flush)} data-part="body" onClick={onBodyClick}>
            {children}
          </div>
        </ScrollArea>
      ) : (
        <div className="contents" data-part="body" onClick={onBodyClick}>
          {children}
        </div>
      )}
    </>,
    sidebarPortalTarget
  )
}
