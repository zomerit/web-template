import { cn, kitMessages } from '@internal/lib'
import { ArrowBackIosNew, Menu } from '@internal/ui/icons'
import { type ReactNode, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { TooltipProvider } from '../ui/Tooltip'
import { AskFloatingButton, AskLayer } from './Ask'
import { Aside } from './Aside'
import { ConnectivityGate } from './ConnectivityGate'
import { LayoutProvider, useLayout } from './LayoutContext'
import { MAIN_ID } from './main-id'
import { partitionNav } from './lib'
import { NavDrawer } from './NavDrawer'
import { NavPanel } from './NavPanel'
import { NavRibbon } from './NavRibbon'
import { NavSidebar } from './NavSidebar'
import { RouteErrorBoundary } from './RouteErrorBoundary'
import { SidebarToggle } from './SidebarToggle'
import type { AskEntry, NavItem, NavMode, SidebarTab } from './types'
import { useLayoutCapabilities } from './use-layout-capabilities'
import { tourAnchor } from '../tour/anchors'

const RIBBON_WIDTH = 16

const s = {
  // WCAG 2.4.1 (Bypass Blocks): the first Tab stop jumps past the nav to the page. Hidden until focused.
  skipLink:
    'sr-only focus:not-sr-only focus:fixed focus:start-2 focus:top-[calc(0.5rem+var(--safe-top))] focus:z-skip-link focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-overlay focus:outline-none focus:ring-2 focus:ring-ring',
  // viewport-fit=cover lets an installed (Home Screen) app draw under the status bar /
  // notch; reserve that inset once here so the HeaderBar/PageHeader start below it.
  //
  // That reserved band is the only place this element's own background shows — everything below
  // it is covered by the header and the shell — so the background *is* the status-bar fill.
  // `--safe-top-fill` lets an app paint it with its topmost chrome (a coloured HeaderBar running
  // all the way to the top edge) instead of leaving a surface-coloured strip above it; it
  // defaults to the shell's own surface, which is what an app with no header wants. Paint only:
  // the OS draws the clock and battery over this band and reserves the tap there, so nothing
  // readable or tappable may live in it; iOS picks the clock's ink from the fill. The
  // status-bar style must stay `default` (vite.config.ts injects it): `black-translucent` moves
  // the web view up under the status bar without growing it, leaving a band at the bottom of the
  // screen that no CSS can paint.
  //
  // `h-full`, not `h-screen`: the body is pinned to the viewport (base.css), and 100vh in Safari
  // means the *largest* viewport — the shell would run past the bottom edge while the toolbars
  // are up, putting the compact nav bar under them.
  // `safeTopOwned`: at compact width the chrome directly under the band can paint it better than
  // this element can — a translucent header needs the page to pass *through* the band, not a
  // plate above it (see `useSafeTopBand`). When something claims it, the reservation moves into
  // the claimer and only the regular-width rule stays here, where the band spans the nav rail
  // and the sidebar column too and no one piece of chrome covers it.
  outer: (safeTopOwned: boolean) =>
    cn(
      'flex flex-col h-full w-full overflow-hidden bg-[var(--safe-top-fill,var(--color-surface))]',
      safeTopOwned ? 'md:pt-[var(--safe-top)]' : 'pt-[var(--safe-top)]'
    ),
  shell: 'relative flex flex-1 min-h-0 w-full overflow-hidden bg-surface-sunken',
  body: 'relative flex flex-1 min-w-0 overflow-hidden',
  content: 'relative flex flex-col flex-1 min-w-0 overflow-hidden bg-background',
  ribbon:
    'absolute inset-0 flex items-center justify-center rounded-none bg-muted border-border-strong cursor-pointer hover:bg-border transition-colors duration-fast',
  // Fallback compact hamburger bar — shown when no PageHeader is on the current page. It can be
  // exposed at the very top edge while some *other* layer (a closed sidebar screen) still holds
  // the band claim, so it takes the inset itself in that case rather than sitting under the clock.
  compactBar: (safeTopOwned: boolean) =>
    cn(
      'flex md:hidden items-center h-12 px-2 border-b border-border bg-surface shrink-0 sticky top-0 z-raised',
      safeTopOwned && 'h-[calc(3rem+var(--safe-top))] pt-[var(--safe-top)]'
    ),
  compactBarBtn:
    'hit-area flex items-center justify-center w-9 h-9 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors duration-fast cursor-pointer',
  // Screen-mode back — same big round button as PageHeader's, flush with the bar's px-2 edge.
  compactBarBack:
    'hit-area flex items-center justify-center w-11 h-11 rounded-full bg-muted text-foreground hover:bg-border active:scale-[0.96] transition-[background-color,transform] duration-fast cursor-pointer',
  // Screen-mode Sidebar: the content region *is* the list until the user picks or goes back.
  // Deliberately between the two fixed compact bars — over PageHeader's action bar (z-sticky),
  // whose actions belong to a page that can't be seen, and under the NavRibbon bar (z-drawer),
  // which stays put the way a tab bar does. The layer runs to the bottom edge rather than
  // stopping above the bar: the glass pill floats clear of the edge and barely tints what is
  // behind it, so a layer that stopped short left the page showing around and through it.
  // Clearance for the bar belongs to the *list* instead (<Sidebar>'s own bottom inset), so the
  // rows scroll under the pill and give it something to refract — a layer padded to sit above
  // the bar leaves a dead strip, and a dead strip behind glass is just an opaque bar. No
  // transition: a screen swaps, it doesn't slide — a slide would read as a drawer that failed
  // to stop. The fill matches NavSidebar's own.
  screen: 'absolute inset-0 z-screen bg-surface',
}

function SidebarRibbon({ visible, onExpand }: { visible: boolean; onExpand: () => void }) {
  return (
    <Button
      unstyled
      onClick={onExpand}
      aria-label={kitMessages().layout.expandSidebar}
      className={s.ribbon}
      style={{
        opacity: visible ? 1 : 0,
        pointerEvents: visible ? 'auto' : 'none',
        transition: 'opacity 200ms ease, background-color 150ms',
      }}
    >
      <div className="flex items-center gap-0.75">
        <span className="w-px h-4 rounded-full bg-muted-foreground" />
        <span className="w-px h-4 rounded-full bg-muted-foreground" />
      </div>
    </Button>
  )
}

export interface LayoutProps {
  navItems: NavItem[]
  navMode?: NavMode
  sidebarTabs?: SidebarTab[]
  hideSidebar?: boolean
  /** The account menu, and any row the app keeps beside it (notifications). At the foot of the nav;
   *  on a phone, the last cell of the bottom bar (ribbon) or the foot of the nav drawer (sidebar). */
  userSlot?: ReactNode | ((ctx: { overflowItems: NavItem[] }) => ReactNode)
  /**
   * The app's Ask entry (its AI assistant): the first nav item on a desktop, a round floating
   * button on a phone. While `ask.open`, `askPanel` is shown — a panel on the right edge on a
   * desktop, a full-screen sheet on a phone.
   */
  ask?: AskEntry
  /** @deprecated Use `ask` — the kit draws the entry and its layer. Still rendered at the foot of the rail. */
  askSlot?: ReactNode
  /** What the Ask layer shows: the app's own header and content. */
  askPanel?: ReactNode
  brandSlot?: ReactNode
  /** Sidebar nav mode only: app-owned custom items at the foot of the NavPanel. */
  navBottomSlot?: ReactNode
  /** Always-on app-level header bar. Omit to hide it (see RFC 0013). */
  headerSlot?: ReactNode
  children: ReactNode
}

function LayoutShell({
  navItems,
  navMode = 'ribbon',
  sidebarTabs,
  hideSidebar: hideSidebarProp = false,
  userSlot,
  ask,
  askPanel,
  askSlot,
  brandSlot,
  navBottomSlot,
  headerSlot,
  children,
}: LayoutProps) {
  // The entry the kit draws (nav item, floating button); `entry: false` keeps only the layer.
  const askEntry = ask && ask.entry !== false ? ask : undefined
  const {
    hideSidebar: hideSidebarCtx,
    isSidebarSnapped,
    snapSidebar,
    expandSidebar,
    sidebarWidth,
    sidebarContainerRef,
    isNavDrawerOpen,
    setNavDrawerOpen,
    pageHeaderMounted,
    hasNavDrawer,
    sidebarCompact,
    isSidebarScreenOpen,
    safeTopOwned,
  } = useLayout()
  const { navLeadingDrawer, primaryNavCount, sidebarMode } = useLayoutCapabilities({ sidebarCompact })
  const { pathname } = useLocation()
  const hideSidebar = hideSidebarProp || hideSidebarCtx
  const isRibbon = navMode === 'ribbon'
  const isNavPanel = navMode === 'sidebar'

  // NavPanel (sidebar mode) has no bottom-bar overflow — resolve a render-prop
  // userSlot with an empty overflow list so its account menu renders as today.
  const panelUserSlot = typeof userSlot === 'function' ? userSlot({ overflowItems: [] }) : userSlot

  // A sidebar shell's account rows are mounted in one place at a time: the foot of the NavPanel or,
  // on a phone, the foot of the drawer while that is on screen. Two copies would run whatever the
  // app put there twice (load its notifications, badge the tab title), and the panel's has to stay
  // for that to go on while the drawer is closed. So the drawer's foot arrives empty, and the rows
  // enter it in the same commit that takes them out of the hidden panel.
  const [drawerBottom, setDrawerBottom] = useState<HTMLElement | null>(null)

  // At compact width, the contextual sidebar moves into the NavDrawer so it doesn't
  // take a column beside Main. NavSidebar rendered here becomes the drawer's content
  // (it sets the portal target that <Sidebar> portals into).
  const sidebarInDrawer = !isNavPanel && !hideSidebar && sidebarMode === 'drawer'
  const sidebarInColumn = !isNavPanel && !hideSidebar && sidebarMode === 'column'
  // Screen mode renders no NavDrawer at all: the same `<NavSidebar fluid />` mounts as a layer
  // over the content region instead. Kept mounted and `hidden` rather than portalled, so the
  // list keeps its scroll position across trips to an item and back.
  const sidebarAsScreen = !isNavPanel && !hideSidebar && sidebarMode === 'screen'

  // For ribbon-mode apps, the bottom bar covers navigation — the drawer only needs
  // to expose contextual sidebar content. For sidebar-mode apps the bottom bar is
  // absent, so the drawer shows the full nav list.
  const drawerNavItems = isRibbon ? [] : partitionNav(navItems, primaryNavCount).all

  // Show the drawer (and its hamburger) only when it has something to display — the same rule
  // LayoutProvider exposes as `hasNavDrawer` for PageHeader and app header bars.
  const drawerHasContent = navLeadingDrawer && hasNavDrawer

  return (
    <div className={s.outer(safeTopOwned)} data-component="Layout">
      <a
        href={`#${MAIN_ID}`}
        className={s.skipLink}
        onClick={(e) => {
          // Move focus, not the URL: a hash would reach the router as a navigation.
          e.preventDefault()
          document.getElementById(MAIN_ID)?.focus()
        }}
      >
        {kitMessages().layout.skipToContent}
      </a>
      {headerSlot}
      <div className={s.shell} data-part="shell">
        {isRibbon && <NavRibbon navItems={navItems} userSlot={userSlot} ask={askEntry} askSlot={askSlot} />}

        {isNavPanel && (
          <NavPanel
            navItems={navItems}
            userSlot={drawerBottom ? undefined : panelUserSlot}
            bottomSlot={navBottomSlot}
            brandSlot={brandSlot}
            ask={askEntry}
          />
        )}

        {/* Left-edge drawer: opens on hamburger press at compact width */}
        {drawerHasContent && !sidebarAsScreen && (
          <NavDrawer
            items={drawerNavItems}
            sidebarContent={sidebarInDrawer ? <NavSidebar tabs={sidebarTabs} fluid /> : undefined}
            bottomRef={isNavPanel && panelUserSlot ? setDrawerBottom : undefined}
            userSlot={drawerBottom ? panelUserSlot : undefined}
            open={isNavDrawerOpen}
            onOpenChange={setNavDrawerOpen}
          />
        )}

        {/* Contextual sidebar column — desktop only (hidden at compact, drawer takes over) */}
        {sidebarInColumn && (
          <div
            ref={sidebarContainerRef}
            data-part="sidebar-column"
            className="relative shrink-0 overflow-hidden"
            style={{
              width: isSidebarSnapped ? RIBBON_WIDTH : sidebarWidth,
              transition: 'width 250ms cubic-bezier(0.4, 0, 0.2, 1)',
            }}
          >
            {/* `inert` as well as aria-hidden while it is away: the column is slid out of sight, not
                unmounted (the list keeps its scroll position), so it must leave the tab order too. */}
            <div
              className="relative h-full"
              inert={isSidebarSnapped || undefined}
              aria-hidden={isSidebarSnapped || undefined}
              style={{
                transform: isSidebarSnapped ? `translateX(${RIBBON_WIDTH - sidebarWidth}px)` : 'translateX(0)',
                transition: 'transform 250ms cubic-bezier(0.4, 0, 0.2, 1)',
              }}
            >
              <NavSidebar tabs={sidebarTabs} />
              <SidebarToggle side="hide" onClick={snapSidebar} />
            </div>

            <SidebarRibbon visible={isSidebarSnapped} onExpand={expandSidebar} />
          </div>
        )}

        <div className={s.body} data-part="body">
          {/* `inert` as well as aria-hidden: the page stays in the DOM behind the screen (to keep
              its own state and scroll), so it must leave both the tab order and the a11y tree. */}
          <div
            className={s.content}
            data-part="content"
            inert={isSidebarScreenOpen || undefined}
            aria-hidden={isSidebarScreenOpen || undefined}
          >
            {/* Fallback compact hamburger bar: shown only when there is no headerSlot (which
                owns the hamburger via HeaderBar's icon slot) and no PageHeader (which owns it
                in its title row). Both of those take priority. */}
            {drawerHasContent && !headerSlot && !pageHeaderMounted && (
              <div className={s.compactBar(safeTopOwned)} data-part="compact-bar">
                <Button
                  type="button"
                  variant="unstyled"
                  size="unstyled"
                  aria-label={sidebarAsScreen ? kitMessages().layout.showSidebar : kitMessages().layout.openNavigation}
                  className={sidebarAsScreen ? s.compactBarBack : s.compactBarBtn}
                  {...tourAnchor.navDrawer}
                  onClick={() => setNavDrawerOpen(true)}
                >
                  <Icon icon={sidebarAsScreen ? ArrowBackIosNew : Menu} size="lg" />
                </Button>
              </div>
            )}
            <RouteErrorBoundary key={pathname}>
              <ConnectivityGate>{children}</ConnectivityGate>
            </RouteErrorBoundary>
          </div>

          {sidebarInColumn && isSidebarSnapped && <SidebarToggle side="show" onClick={expandSidebar} />}

          {sidebarAsScreen && (
            <div className={s.screen} hidden={!isNavDrawerOpen} data-component="NavSidebar" data-part="screen">
              <NavSidebar tabs={sidebarTabs} fluid />
            </div>
          )}
        </div>
        <Aside />
      </div>
      {askEntry && <AskFloatingButton ask={askEntry} />}
      {ask && <AskLayer ask={ask}>{askPanel}</AskLayer>}
    </div>
  )
}

export function Layout(props: LayoutProps) {
  const navMode = props.navMode ?? 'ribbon'
  const { primaryNavCount } = useLayoutCapabilities()
  // Mirrors what LayoutShell puts in the drawer: ribbon shells keep nav in the bottom bar, and only
  // sidebar shells have their account rows there.
  const hasDrawerNavItems =
    (navMode !== 'ribbon' && partitionNav(props.navItems, primaryNavCount).all.length > 0) ||
    (navMode === 'sidebar' && !!props.userSlot)
  return (
    <TooltipProvider delayDuration={300}>
      <LayoutProvider navMode={navMode} hasDrawerNavItems={hasDrawerNavItems} hasHeaderSlot={!!props.headerSlot}>
        <LayoutShell {...props} />
      </LayoutProvider>
    </TooltipProvider>
  )
}
