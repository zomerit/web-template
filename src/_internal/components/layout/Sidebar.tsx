import { cn } from '@internal/lib'
import { type MouseEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { ScrollArea } from '../ui'
import { useLayout } from './LayoutContext'
import { isDrawerDismissingClick, type SidebarCompact } from './lib'
import { SidebarHeader } from './SidebarHeader'
import type { HeaderAction } from './types'
import { HEADER_HAIRLINE_TRAVEL } from './use-header-progress'
import { useLayoutCapabilities } from './use-layout-capabilities'

const s = {
  surface: 'relative flex flex-col flex-1 min-h-0',
  inner: (flush: boolean) => cn('flex flex-col gap-0.5', !flush && 'p-2'),
  // The resting half of the large-title pair: the section's name set big, directly under the
  // (transparent) header, scrolling away with the list. Same left edge as the header's own
  // title, so the two read as one name changing size rather than two labels swapping.
  largeTitle: 'px-3 pb-2 pt-1 text-[2.125rem] font-bold tracking-tight text-foreground truncate',
}

interface SidebarProps {
  title?: string
  /** Makes the title (header and large title) a link to this in-app path. */
  titleTo?: string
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

/**
 * Drives `--header-progress` (0 → 1) on the sidebar surface from the list's scroll position,
 * the way iOS drives its large-title collapse.
 *
 * Written straight to the DOM rather than held in state: this runs on every scroll frame, and
 * re-rendering the whole sidebar tree (a file tree, a task list) 60 times a second to move one
 * opacity is the difference between a collapse that tracks the finger and one that stutters.
 * Everything that reacts to it — the header's title, its hairline, the large title — does so in
 * CSS off that one custom property.
 */
function useLargeTitleProgress(enabled: boolean, mountedInto: HTMLElement | null, title: string) {
  const surfaceRef = useRef<HTMLDivElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const largeTitleRef = useRef<HTMLDivElement>(null)
  // The floating header overlays the list, so the list has to start below it. Measured rather
  // than guessed: the row grows with the action buttons, the leading slot and the text scale.
  const [headerHeight, setHeaderHeight] = useState(0)

  // `mountedInto` and `title` are in the deps because this measures the DOM, and the DOM it
  // measures does not exist on the first render: <Sidebar> renders nothing until the portal
  // target is handed to it, so the refs are still null. Without them the effect ran once
  // against an empty tree, bailed, and never came back — leaving the property unwritten and
  // both halves of the title on screen until the user's first scroll wrote it by hand.
  useLayoutEffect(() => {
    const surface = surfaceRef.current
    const viewport = viewportRef.current
    if (!surface || !viewport) return

    const header = surface.querySelector<HTMLElement>('[data-component="SidebarHeader"]')
    if (!header) return

    const onScroll = () => {
      // With a large title the header is fully engaged — hairline at strength, compact title in —
      // exactly when the big name has gone behind the bar; without one, the usual nudge.
      const travel = (enabled && largeTitleRef.current?.offsetHeight) || HEADER_HAIRLINE_TRAVEL
      const p = Math.min(1, Math.max(0, viewport.scrollTop / travel))
      surface.style.setProperty('--header-progress', p.toFixed(3))
    }

    const measure = () => {
      setHeaderHeight(header.offsetHeight)
      onScroll()
    }

    // Both ends of the pair: the header's height sets where the list starts, the large title's
    // sets how far it travels — and the large title is laid out after the padding it depends on.
    const ro = new ResizeObserver(measure)
    ro.observe(header)
    if (largeTitleRef.current) ro.observe(largeTitleRef.current)
    measure()

    viewport.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      viewport.removeEventListener('scroll', onScroll)
      ro.disconnect()
    }
  }, [enabled, mountedInto, title])

  return { surfaceRef, viewportRef, largeTitleRef, headerHeight }
}

export function Sidebar({
  title,
  titleTo,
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
    sidebarCompact,
    hasHeaderSlot,
  } = useLayout()
  const { navLeadingDrawer } = useLayoutCapabilities()
  // The large title is a phone pattern: it trades a third of a short screen for the section's
  // name. At regular width the header already has room for it, and the list is the point.
  const largeTitle = scrollable && navLeadingDrawer && !!title
  // As a screen the list runs to the bottom edge, under the compact nav bar — so the last row
  // needs the bar's own clearance to stay reachable, and the rows above it give a glass bar
  // something to refract on the way past.
  const asScreen = navLeadingDrawer && sidebarCompact === 'screen'
  // As a screen this header is the top of the app, so it — not the shell — paints the
  // status-bar band: the rows scroll up through it and blur into the glass, instead of
  // stopping under a solid plate the blur has nothing to pick up from. An app HeaderBar
  // would be above it and keeps the band itself.
  const ownsSafeTop = asScreen && !hasHeaderSlot
  const { surfaceRef, viewportRef, largeTitleRef, headerHeight } = useLargeTitleProgress(
    largeTitle,
    sidebarPortalTarget,
    title ?? ''
  )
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
    <div ref={surfaceRef} className={s.surface} data-part="sidebar-surface">
      <SidebarHeader
        title={title ?? ''}
        titleTo={titleTo}
        actions={actions}
        leading={leading}
        titleFollowsScroll={largeTitle}
        floating={scrollable}
        ownsSafeTop={ownsSafeTop}
      />
      {scrollable ? (
        <ScrollArea fit data-component="Sidebar" viewportRef={viewportRef}>
          {/* The header floats over this, so the list starts below it — and the large title,
              being the first thing in the list, sits right under the bar at rest. */}
          <div
            style={{ paddingTop: headerHeight }}
            // In the column, under a finger, the round Hide button floats over the bottom right
            // corner: the same clearance keeps the last row out from under it.
            className={cn(
              asScreen && 'pb-[calc(var(--content-bottom-inset)+1rem)]',
              !navLeadingDrawer && 'any-pointer-coarse:pb-16'
            )}
          >
            {largeTitle && (
              // aria-hidden: the same name is already on the header's own title, which stays in
              // the DOM at every scroll position. Two copies would read it twice.
              <div
                ref={largeTitleRef}
                aria-hidden
                data-part="large-title"
                className={s.largeTitle}
                style={{ opacity: 'calc(1 - var(--header-progress, 0))' }}
              >
                {titleTo ? (
                  <Link to={titleTo} tabIndex={-1}>
                    {title}
                  </Link>
                ) : (
                  title
                )}
              </div>
            )}
            <div className={s.inner(flush)} data-part="body" onClick={onBodyClick}>
              {children}
            </div>
          </div>
        </ScrollArea>
      ) : (
        <div className="contents" data-part="body" onClick={onBodyClick}>
          {children}
        </div>
      )}
    </div>,
    sidebarPortalTarget
  )
}
