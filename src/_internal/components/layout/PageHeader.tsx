import { cn } from '@internal/lib'
import { ArrowBackIosNew, LeftPanelClose, LeftPanelOpen, Menu } from '@internal/ui/icons'
import { type ReactNode, useEffect, useLayoutEffect, useRef } from 'react'
import { Button } from '../ui/Button'
import { IconButton } from '../ui/IconButton'
import { Spinner } from '../ui/Spinner'
import { headerBackClass, headerIconClass, placementOf, useHeaderIconSize } from './header-icon'
import { HeaderRow } from './HeaderRow'
import { useLayout } from './LayoutContext'
import { ACTION_BAR_HEIGHT } from './lib'
import type { Breadcrumb, HeaderAction } from './types'
import { HEADER_HAIRLINE_STYLE } from './use-header-progress'
import { useLayoutCapabilities } from './use-layout-capabilities'
import { useSafeTopBand } from './use-safe-top-band'
import { tourAnchor, tourNoClickIf } from '../tour/anchors'

const s = {
  /**
   * The top row is the shared `HeaderRow`, so the page's title row lines up with the sidebar's and
   * the aside's; breadcrumbs, when there are any, sit under it. At regular width the bottom edge
   * is the hairline every region header draws once content scrolls under it (`<Page>` writes
   * `--header-progress` from Main's scroll).
   *
   * `ownsSafeTop` — the header is the topmost chrome on a phone, so it runs to the top edge and
   * takes the status-bar inset on top of its own row (see `useSafeTopBand`). At regular width and
   * under an app HeaderBar the shell keeps the inset.
   *
   * `floating` — at compact width it floats over the page as the same scrim a compact
   * `SidebarHeader` is: the page's own background, solid through the band (`--safe-top`) and
   * fading to nothing at the header's bottom edge, so content scrolling up dissolves into it
   * instead of stopping at a hard edge. `Main` starts its content below it via
   * `--page-header-offset`. No line — it would cut the fade in two.
   */
  root: (floating: boolean, ownsSafeTop: boolean) =>
    cn(
      // Regular width: the page surface fading to 70% — the same white-to-translucent wash the
      // sidebar header carries — so the title row reads as part of one family with it.
      'flex flex-col md:border-b md:bg-gradient-to-b md:from-background md:to-background/70',
      floating &&
        cn(
          'absolute inset-x-0 top-0 z-10',
          // Solid through the status-bar band (or, under an app HeaderBar where that is 0, the
          // top half of the row) and fading to nothing at the bottom edge.
          'bg-[linear-gradient(to_bottom,var(--color-background)_max(var(--safe-top,0px),50%),transparent)]',
          '[@media(prefers-reduced-transparency:reduce)]:bg-background'
        ),
      ownsSafeTop && 'pt-[var(--safe-top)] md:pt-0'
    ),
  breadcrumb: {
    root: 'flex items-center flex-wrap gap-1 px-4 md:px-6 pb-2 -mt-1.5',
    item: 'flex items-center gap-1',
    separator: 'text-subtle-foreground text-xs',
    link: 'text-xs text-subtle-foreground hover:text-primary transition-colors duration-200',
    current: 'text-xs text-subtle-foreground',
  },
  // The page's primary actions at compact width. `flat` sits on the bottom edge under the nav
  // bar, which is opaque anyway; `glass` floats clear *above* the pill instead of running under
  // it — an edge-to-edge plate behind a translucent bar is a plate you can see, and it turns the
  // glass back into paint.
  bottomBar: {
    flat: 'fixed inset-x-0 bottom-0 z-30 flex md:hidden justify-end gap-2 px-4 pt-3 bg-surface border-t border-border [padding-bottom:calc(0.75rem+var(--content-bottom-inset))]',
    glass: 'fixed inset-x-3 z-30 flex md:hidden justify-end gap-2 [bottom:calc(var(--content-bottom-inset)+0.5rem)]',
  },
  bottomPrimary: (inline: boolean) =>
    cn(
      'h-11 px-4 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-sm font-medium transition-colors duration-200 cursor-pointer',
      !inline && 'flex-1'
    ),
  // Spinner's arcs default to the primary, which vanishes on a solid `bg-primary` button — match the button's own ink instead.
  primarySpinner: 'border-t-current border-r-current',
  hamburger: '-ml-1',
  // Only where there is a touch screen: a mouse already has the column's edge to drag, and the
  // ribbon it leaves behind to click.
  sidebarToggle: '-ml-1 hidden any-pointer-coarse:flex',
}

interface PageHeaderProps {
  title: string
  breadcrumbs?: Breadcrumb[]
  actions?: HeaderAction[]
  /** Pinned content at the end of the floating header (the page's notifications), so the content offset includes it. */
  below?: ReactNode
}

export function PageHeader({ title, breadcrumbs = [], actions = [], below }: PageHeaderProps) {
  const { headerActionMode, navLeadingDrawer } = useLayoutCapabilities()
  const {
    setNavDrawerOpen,
    setPageHeaderMounted,
    hasNavDrawer,
    sidebarCompact,
    isSidebarScreenOpen,
    navBarStyle,
    hasHeaderSlot,
    hideSidebar,
    sidebarCanUseDrawer,
    isSidebarSnapped,
    snapSidebar,
    expandSidebar,
  } = useLayout()
  const compact = headerActionMode === 'bottom-bar'

  // Tell the shell a PageHeader is present so it suppresses the fallback hamburger bar.
  useEffect(() => {
    setPageHeaderMounted(true)
    return () => setPageHeaderMounted(false)
  }, [setPageHeaderMounted])

  // On a phone with no app HeaderBar above it, this header *is* the top of the app — so it paints
  // the status-bar band rather than leaving the shell to fill it with a flat strip.
  const ownsSafeTop = navLeadingDrawer && !hasHeaderSlot
  useSafeTopBand(ownsSafeTop)

  // At compact width the header floats over the page (see `s.root`), out of flow — so publish how
  // much of the page it covers, plus the Page's own header/body gap, for `Main` to start its
  // content under. Measured rather than guessed: breadcrumbs, a wrapped title and the text scale
  // all change it.
  const rootRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = rootRef.current
    if (!navLeadingDrawer || !el) return
    const root = document.documentElement.style
    const ro = new ResizeObserver(() => root.setProperty('--page-header-offset', `calc(${el.offsetHeight}px + 0.5rem)`))
    ro.observe(el)
    return () => {
      ro.disconnect()
      root.setProperty('--page-header-offset', '0px')
    }
  }, [navLeadingDrawer])

  const primaryActions = actions.filter(
    (a) =>
      placementOf(a) === 'primary' &&
      !(a.disabled && a.modifiers?.includes('compact-hide-disabled')) &&
      !a.modifiers?.includes('title-adjacent') &&
      !a.modifiers?.includes('adjacent-prev') &&
      !a.modifiers?.includes('desktop-only')
  )

  // Publish the compact action bar's height so content (Main) can clear it — the same contract
  // as NavRibbon's `--bottom-nav-height` (RFC 0030 §5), and only while the bar is actually on
  // screen: a page without primary actions, or one covered by a screen-mode Sidebar, reserves
  // nothing for it. Main used to guess a fixed 4.75rem for every page instead, which left a
  // dead band at the end of every scroll on the pages that had no bar.
  const hasBottomBar = compact && !isSidebarScreenOpen && primaryActions.length > 0
  useEffect(() => {
    if (!hasBottomBar) return
    document.documentElement.style.setProperty('--bottom-action-bar-height', ACTION_BAR_HEIGHT[navBarStyle])
    return () => document.documentElement.style.setProperty('--bottom-action-bar-height', '0px')
  }, [hasBottomBar, navBarStyle])

  const iconSize = useHeaderIconSize()
  // At regular width the Sidebar is a column beside Main, put away by dragging its edge to the
  // left — a mouse gesture a finger on a tablet can't make. So under a finger the title row
  // starts with the sidebar button iPad apps carry: it hides the column, and brings it back.
  // `sidebarCanUseDrawer` is false in a NavPanel shell, which renders no Sidebar column at all.
  const sidebarInColumn = !navLeadingDrawer && sidebarCanUseDrawer && !hideSidebar
  const sidebarToggle = sidebarInColumn && (
    <IconButton
      type="button"
      icon={isSidebarSnapped ? LeftPanelOpen : LeftPanelClose}
      iconSize={iconSize}
      aria-label={isSidebarSnapped ? 'Show sidebar' : 'Hide sidebar'}
      className={cn(headerIconClass(), s.sidebarToggle)}
      onClick={isSidebarSnapped ? expandSidebar : snapSidebar}
    />
  )
  const hamburger = navLeadingDrawer && hasNavDrawer && (
    <IconButton
      type="button"
      // A screen is a list/detail stack: the list is *behind* this page, so the control that goes
      // to it is a back chevron, not a menu. A drawer really is a menu — it slides in over the
      // page the user keeps.
      icon={sidebarCompact === 'screen' ? ArrowBackIosNew : Menu}
      iconSize={iconSize}
      // In screen mode the button reveals the section's list, not the app nav — and "Sidebar" is
      // the name users are taught for it.
      aria-label={sidebarCompact === 'screen' ? 'Show sidebar' : 'Open navigation'}
      className={sidebarCompact === 'screen' ? headerBackClass : cn(headerIconClass(), s.hamburger)}
      {...tourAnchor.navDrawer}
      onClick={() => setNavDrawerOpen(true)}
    />
  )
  const leading = hamburger || sidebarToggle

  return (
    <div
      ref={rootRef}
      className={s.root(navLeadingDrawer, ownsSafeTop)}
      style={HEADER_HAIRLINE_STYLE}
      data-component="PageHeader"
      data-floating={navLeadingDrawer || undefined}
    >
      {/* Regular: primary top-right, secondary inline, overflow in ⋯.
          Compact: primary → bottom toolbar, secondary + overflow → ⋯ in the header. */}
      <HeaderRow
        region="page"
        title={title}
        titleAs="h1"
        leading={leading}
        actions={actions}
        labels
        foldIntoOverflow={compact}
      />
      {breadcrumbs.length > 0 && (
        <nav className={s.breadcrumb.root} aria-label="Breadcrumb" data-part="breadcrumbs">
          {breadcrumbs.map((crumb, i) => (
            <span key={i} className={s.breadcrumb.item}>
              {i > 0 && (
                <span aria-hidden className={s.breadcrumb.separator}>
                  /
                </span>
              )}
              {crumb.href ? (
                <a href={crumb.href} className={s.breadcrumb.link}>
                  {crumb.label}
                </a>
              ) : (
                <span aria-current="page" className={s.breadcrumb.current}>
                  {crumb.label}
                </span>
              )}
            </span>
          ))}
        </nav>
      )}

      {navLeadingDrawer && below}

      {/* Compact: primary actions become a fixed full-width bottom toolbar. Hidden while a
          screen-mode Sidebar covers the page — the bar is fixed, so `inert` on the content
          region can't take it away, and acting on a page you can't see is a trap. */}
      {hasBottomBar && (
        <div className={s.bottomBar[navBarStyle]} data-part="bottom-bar">
          {primaryActions.map((action, i) => (
            <Button
              unstyled
              key={action.name ?? action.label ?? i}
              type="button"
              onClick={action.handler}
              {...tourAnchor.action('page', action.name)}
              {...tourNoClickIf(action.modifiers?.includes('danger'))}
              className={s.bottomPrimary(!!action.modifiers?.includes('inline'))}
              startIcon={action.loading ? undefined : action.icon}
              disabled={action.loading || action.disabled}
            >
              {action.loading && <Spinner size="sm" className={s.primarySpinner} aria-hidden="true" />}
              {action.label}
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}
