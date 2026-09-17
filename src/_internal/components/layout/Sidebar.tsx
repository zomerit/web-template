import { cn } from '@internal/lib'
import { type MouseEvent, type ReactNode, useEffect, useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ScrollArea } from '../ui'
import { useLayout } from './LayoutContext'
import { isDrawerDismissingClick, type SidebarCompact } from './lib'
import { SidebarHeader } from './SidebarHeader'
import type { HeaderAction } from './types'
import { useLayoutCapabilities } from './use-layout-capabilities'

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
  /**
   * At compact width, open the NavDrawer when the user arrives on the page, so the sidebar is
   * seen first. Default `true`. Pass `false` when Main is the point of the page (a chat, a
   * dashboard), or tie it to the selection (`openOnCompact={!selectedId}`) so a deep link to an
   * item lands on the item. Read once, on mount; never reopens after a pick in the drawer.
   */
  openOnCompact?: boolean
  /**
   * How this page's sidebar presents itself at compact width — overrides the app's
   * `--nav-sidebar-compact` token for as long as the page is mounted.
   *
   * - `drawer` — slides over Main, dismissed by tapping outside.
   * - `screen` — takes the whole content region as a list/detail stack: picking an item goes to
   *   it, Back returns. Only for a sidebar the user *picks from* (a list, a tree). A sidebar of
   *   filters has no pick to move the user onward, so a screen strands them — leave those as a
   *   drawer, where tapping outside is the way out.
   */
  compact?: SidebarCompact
}

export function Sidebar({
  title,
  actions,
  leading,
  children,
  scrollable = true,
  flush = false,
  openOnCompact = true,
  compact,
}: SidebarProps) {
  const {
    sidebarPortalTarget,
    setHideSidebar,
    isNavDrawerOpen,
    setNavDrawerOpen,
    closeNavDrawerFromPick,
    navDrawerAutoOpenSuppressed,
    sidebarCanUseDrawer,
    setSidebarCompactOverride,
  } = useLayout()
  const { navLeadingDrawer } = useLayoutCapabilities()
  // Decided once, on arrival — later prop or width changes don't pop the drawer open.
  const [openOnArrival] = useState(
    () => openOnCompact && navLeadingDrawer && sidebarCanUseDrawer && !navDrawerAutoOpenSuppressed
  )

  // Before paint, and before the auto-open effect below: an override applied afterwards would
  // open a drawer on arrival and only then turn it into a screen.
  useLayoutEffect(() => {
    if (!compact) return
    setSidebarCompactOverride(compact)
    return () => setSidebarCompactOverride(null)
  }, [compact, setSidebarCompactOverride])

  useEffect(() => {
    setHideSidebar(false)
    return () => setHideSidebar(true)
  }, [setHideSidebar])

  // `auto` — an arrival, not a request: in screen mode it replaces the history entry, so Back
  // leaves the page instead of revealing one the user never asked for.
  useEffect(() => {
    if (openOnArrival) setNavDrawerOpen(true, { auto: true })
  }, [openOnArrival, setNavDrawerOpen])

  // At compact width the sidebar lives in the NavDrawer, covering Main. Picking an item (a topic,
  // a file, a row) is a request to see it, so close the drawer. A React handler on purpose: it
  // follows the React tree through the portal and honours stopPropagation from row-internal
  // controls (a row's ⋯ menu button). See isDrawerDismissingClick for what counts as a pick.
  const onBodyClick = (e: MouseEvent<HTMLDivElement>) => {
    if (!isNavDrawerOpen) return
    // Router links always preventDefault (they navigate client-side), so that alone doesn't
    // mean a control opted out of the pick.
    const isLink = e.target instanceof Element && !!e.target.closest('a[href]')
    if (e.defaultPrevented && !isLink) return
    if (isDrawerDismissingClick(e.target, e.currentTarget)) closeNavDrawerFromPick()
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
