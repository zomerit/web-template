import { cn } from '@internal/lib'
import { ArrowBackIosNew, Menu, MoreHoriz } from '@internal/ui/icons'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { Button } from '../ui/Button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../ui/DropdownMenu'
import { Icon } from '../ui/Icon'
import { IconButton } from '../ui/IconButton'
import { Spinner } from '../ui/Spinner'
import { Tooltip } from '../ui/Tooltip'
import { useLayout } from './LayoutContext'
import { ACTION_BAR_HEIGHT } from './lib'
import type { ActionPlacement, Breadcrumb, HeaderAction } from './types'
import { useLayoutCapabilities } from './use-layout-capabilities'
import { useSafeTopBand } from './use-safe-top-band'

const s = {
  /**
   * `ownsSafeTop` — the header is the topmost chrome on a phone, so it runs to the top edge and
   * takes the status-bar inset on top of its own padding (see `useSafeTopBand`). At regular width
   * and under an app HeaderBar the shell keeps the inset, and this stays a plain pt-4/pt-6.
   *
   * `floating` — at compact width it floats over the page as the same scrim a compact
   * `SidebarHeader` is: the page's own background, solid through the band (`--safe-top`) and
   * fading to nothing at the header's bottom edge, so content scrolling up dissolves into it
   * instead of stopping at a hard edge. `Main` starts its content below it via
   * `--page-header-offset`. No line — it would cut the fade in two.
   */
  root: (floating: boolean, ownsSafeTop: boolean) =>
    cn(
      'flex flex-col gap-1.5 px-4 pt-4 pb-2 md:px-6 md:pt-6',
      floating &&
        cn(
          'absolute inset-x-0 top-0 z-10',
          'bg-[linear-gradient(to_bottom,var(--color-background)_var(--safe-top,0px),transparent)]',
          '[@media(prefers-reduced-transparency:reduce)]:bg-background'
        ),
      ownsSafeTop && 'pt-[calc(1rem+var(--safe-top))] md:pt-6'
    ),
  leading: 'flex items-center gap-2',
  /**
   * 40px on touch, back to 36 where the pointer is a mouse — the same pair `SidebarHeader` uses,
   * and for the same reason: 36 is a mouse size, and these sit in the top corner, the part of a
   * phone a thumb reaches for worst. A fixed 36 here was why every app ended up hand-rolling
   * `p-1.5 sm:p-1` onto its own header buttons.
   */
  touchTarget: 'hit-area w-10 h-10 md:w-9 md:h-9 tap-target active:scale-[0.96]',
  /**
   * On a phone a bare glyph floating over the page has no visible edge, so the plain icon
   * buttons (hamburger, ⋯, title-adjacent and secondary icons) sit on a soft round `muted`
   * disc there — the same fill as the screen-mode `back` button, light enough not to compete
   * with the title. Back to the flat rounded-md glyph where the pointer is a mouse. Filled
   * buttons (`back`, `accent`) already show their edge and skip it.
   */
  outline: 'rounded-full md:rounded-md max-md:bg-muted',
  // Spinner's arcs default to the primary, which vanishes on a solid `bg-primary` button — match the button's own ink instead.
  primarySpinner: 'border-t-current border-r-current',
  hamburger:
    'flex items-center justify-center -ml-1 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-[background-color,color,transform] duration-150 shrink-0 cursor-pointer',
  // Screen-mode back: the only way back to the section's list on a phone, so it's a big round
  // thumb target pulled to the panel's left edge (the header's px-4 minus 2 → 8px gutter).
  back: 'hit-area flex items-center justify-center -ml-2 w-11 h-11 rounded-full bg-muted text-foreground hover:bg-border active:scale-[0.96] transition-[background-color,transform] duration-150 shrink-0 cursor-pointer',
  overflow: {
    trigger:
      'flex items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-[background-color,color,transform] duration-150 shrink-0 cursor-pointer',
    item: 'gap-2',
  },
  // The page's primary actions at compact width. `flat` sits on the bottom edge under the nav
  // bar, which is opaque anyway; `glass` floats clear *above* the pill instead of running under
  // it — an edge-to-edge plate behind a translucent bar is a plate you can see, and it turns the
  // glass back into paint.
  bottomBar: {
    flat: 'fixed inset-x-0 bottom-0 z-30 flex md:hidden gap-2 px-4 pt-3 bg-surface border-t border-border [padding-bottom:calc(0.75rem+var(--content-bottom-inset))]',
    glass: 'fixed inset-x-3 z-30 flex md:hidden gap-2 [bottom:calc(var(--content-bottom-inset)+0.5rem)]',
  },
  bottomPrimary:
    'flex-1 h-11 px-4 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-sm font-medium transition-colors duration-200 cursor-pointer',
  // A filled disc in the theme accent — `accent` on an icon-only action. The ink is
  // `primary-foreground`, never `text-primary`: that would be the accent on top of itself.
  accentIcon:
    'flex items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary-hover transition-[background-color,transform] duration-150 shrink-0 cursor-pointer',
  header: {
    root: 'flex min-w-0 flex-col gap-1.5',
    breadcrumb: {
      root: 'flex items-center flex-wrap gap-1',
      item: 'flex items-center gap-1',
      separator: 'text-subtle-foreground text-xs',
      link: 'text-xs text-subtle-foreground hover:text-primary transition-colors duration-200',
      current: 'text-xs text-subtle-foreground',
    },
    contentRow: 'flex items-start justify-between gap-4',
    titleRow: 'flex min-w-0 items-center gap-2.5',
    title: 'truncate text-[22px] font-bold text-foreground tracking-tight',
    titleStack: 'flex min-w-0 flex-col gap-1.5',
  },
  actions: 'flex items-center gap-2 shrink-0',
  action: {
    primary:
      'h-10 md:h-9 px-4 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-sm font-medium transition-colors duration-200 shrink-0 cursor-pointer tap-target',
    titleAdjacent:
      'px-2.5 py-1.5 md:py-1 rounded-md text-xs font-medium border border-border-strong text-muted-foreground hover:bg-muted hover:text-foreground transition-colors duration-150 shrink-0 cursor-pointer tap-target',
    titleAdjacentIcon:
      'flex items-center justify-center rounded-md text-subtle-foreground hover:text-foreground hover:bg-muted transition-[background-color,color,transform] duration-150 shrink-0 cursor-pointer',
    icon: (danger: boolean) =>
      cn(
        'flex items-center justify-center rounded-md transition-[background-color,color,transform] duration-150 cursor-pointer',
        danger
          ? 'text-destructive hover:bg-destructive-subtle hover:text-destructive-subtle-foreground'
          : 'text-muted-foreground hover:bg-muted hover:text-foreground'
      ),
  },
}

function PageHeaderAction({ action, titleAdjacent = false }: { action: HeaderAction; titleAdjacent?: boolean }) {
  if (action.custom) return <>{action.custom}</>

  const isDanger = action.modifiers?.includes('danger') ?? false
  const isAccent = action.modifiers?.includes('accent') ?? false
  const isLoading = action.loading ?? false
  const isDisabled = isLoading || (action.disabled ?? false)

  if (titleAdjacent) {
    if (action.icon) {
      const el = (
        <IconButton
          type="button"
          aria-label={action.label ?? action.tooltip}
          onClick={action.handler}
          className={cn(s.action.titleAdjacentIcon, s.touchTarget, s.outline)}
          icon={action.icon}
          iconSize="lg"
          disabled={isDisabled}
        />
      )
      const tip = action.tooltip ?? action.label
      return tip ? (
        <Tooltip content={tip} side="bottom" sideOffset={6}>
          {el}
        </Tooltip>
      ) : (
        el
      )
    }
    return (
      <Button unstyled type="button" onClick={action.handler} className={s.action.titleAdjacent} disabled={isDisabled}>
        {action.label}
      </Button>
    )
  }

  if (action.icon) {
    if (action.label) {
      return (
        <Button
          unstyled
          type="button"
          onClick={action.handler}
          className={s.action.primary}
          startIcon={isLoading ? undefined : action.icon}
          disabled={isDisabled}
        >
          {isLoading && <Spinner size="sm" className={s.primarySpinner} aria-hidden="true" />}
          {action.label}
        </Button>
      )
    }

    const el = (
      <IconButton
        type="button"
        aria-label={action.label ?? action.tooltip}
        onClick={action.handler}
        className={cn(isAccent ? s.accentIcon : cn(s.action.icon(isDanger), s.outline), s.touchTarget)}
        icon={action.icon}
        iconSize="lg"
        disabled={isDisabled}
      />
    )
    const tip = action.tooltip ?? action.label
    return tip ? (
      <Tooltip content={tip} side="bottom" sideOffset={6}>
        {el}
      </Tooltip>
    ) : (
      el
    )
  }

  return (
    <Button unstyled type="button" onClick={action.handler} className={s.action.primary} disabled={isDisabled}>
      {action.label}
    </Button>
  )
}

/** ⋯ dropdown holding actions that don't get their own header button. */
function OverflowMenu({ actions }: { actions: HeaderAction[] }) {
  if (actions.length === 0) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={cn(s.overflow.trigger, s.touchTarget, s.outline)} aria-label="More actions">
        <Icon icon={MoreHoriz} size="lg" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8}>
        {actions.map((action, i) => (
          <DropdownMenuItem
            key={action.name ?? action.label ?? i}
            className={s.overflow.item}
            destructive={action.modifiers?.includes('danger')}
            disabled={action.loading || action.disabled}
            onSelect={action.handler}
          >
            {action.icon && <Icon icon={action.icon} size="sm" />}
            {action.label ?? action.tooltip}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

interface PageHeaderProps {
  title: string
  breadcrumbs?: Breadcrumb[]
  actions?: HeaderAction[]
}

const placementOf = (a: HeaderAction): ActionPlacement => a.placement ?? 'secondary'

export function PageHeader({ title, breadcrumbs = [], actions = [] }: PageHeaderProps) {
  const { headerActionMode, navLeadingDrawer } = useLayoutCapabilities()
  const {
    setNavDrawerOpen,
    setPageHeaderMounted,
    hasNavDrawer,
    sidebarCompact,
    isSidebarScreenOpen,
    navBarStyle,
    hasHeaderSlot,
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

  const adjacentPrevActions = actions.filter((a) => a.modifiers?.includes('adjacent-prev'))
  const titleAdjacentActions = actions.filter((a) => a.modifiers?.includes('title-adjacent'))
  const trailingActions = actions.filter(
    (a) =>
      !a.modifiers?.includes('title-adjacent') &&
      !a.modifiers?.includes('adjacent-prev') &&
      // legacy desktop-only → hidden at compact width.
      !(compact && a.modifiers?.includes('desktop-only'))
  )

  const primaryActions = trailingActions.filter((a) => placementOf(a) === 'primary')
  const secondaryActions = trailingActions.filter((a) => placementOf(a) === 'secondary')
  const overflowActions = trailingActions.filter((a) => placementOf(a) === 'overflow')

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

  const titleRow = (
    <div className={s.header.titleRow} data-part="title-row">
      {navLeadingDrawer && hasNavDrawer && (
        <IconButton
          type="button"
          // A screen is a list/detail stack: the list is *behind* this page, so the control
          // that goes to it is a back chevron, not a menu. A drawer really is a menu — it
          // slides in over the page the user keeps.
          icon={sidebarCompact === 'screen' ? ArrowBackIosNew : Menu}
          iconSize="lg"
          // In screen mode the button reveals the section's list, not the app nav — and
          // "Sidebar" is the name users are taught for it.
          aria-label={sidebarCompact === 'screen' ? 'Show sidebar' : 'Open navigation'}
          className={sidebarCompact === 'screen' ? s.back : cn(s.hamburger, s.touchTarget, s.outline)}
          onClick={() => setNavDrawerOpen(true)}
        />
      )}
      {adjacentPrevActions.map((action, i) => (
        <PageHeaderAction key={action.name ?? action.label ?? i} action={action} titleAdjacent />
      ))}
      <h1 className={s.header.title}>{title}</h1>
      {titleAdjacentActions.map((action, i) => (
        <PageHeaderAction key={action.name ?? action.label ?? i} action={action} titleAdjacent />
      ))}
    </div>
  )

  // Regular: primary top-right, secondary inline, overflow in ⋯.
  // Compact: primary → bottom toolbar, secondary + overflow → ⋯ in the header.
  const headerTrailing = compact ? [...secondaryActions, ...overflowActions] : []

  return (
    <div
      ref={rootRef}
      className={s.root(navLeadingDrawer, ownsSafeTop)}
      data-component="PageHeader"
      data-floating={navLeadingDrawer || undefined}
    >
      <div className={s.header.contentRow}>
        <div className={s.header.titleStack}>
          {titleRow}
          {breadcrumbs.length > 0 && (
            <nav className={s.header.breadcrumb.root} aria-label="Breadcrumb" data-part="breadcrumbs">
              {breadcrumbs.map((crumb, i) => (
                <span key={i} className={s.header.breadcrumb.item}>
                  {i > 0 && (
                    <span aria-hidden className={s.header.breadcrumb.separator}>
                      /
                    </span>
                  )}
                  {crumb.href ? (
                    <a href={crumb.href} className={s.header.breadcrumb.link}>
                      {crumb.label}
                    </a>
                  ) : (
                    <span aria-current="page" className={s.header.breadcrumb.current}>
                      {crumb.label}
                    </span>
                  )}
                </span>
              ))}
            </nav>
          )}
        </div>
        {compact
          ? headerTrailing.length > 0 && (
              <div className={s.actions} data-part="actions">
                <OverflowMenu actions={headerTrailing} />
              </div>
            )
          : trailingActions.length > 0 && (
              <div className={s.actions} data-part="actions">
                {secondaryActions.map((action, i) => (
                  <PageHeaderAction key={action.name ?? action.label ?? i} action={action} />
                ))}
                {primaryActions.map((action, i) => (
                  <PageHeaderAction key={action.name ?? action.label ?? i} action={action} />
                ))}
                <OverflowMenu actions={overflowActions} />
              </div>
            )}
      </div>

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
              className={s.bottomPrimary}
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
