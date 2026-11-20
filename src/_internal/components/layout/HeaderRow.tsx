import { cn, kitMessages } from '@internal/lib'
import { MoreHoriz } from '@internal/ui/icons'
import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../ui/Button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../ui/DropdownMenu'
import { tourAnchor, tourNoClickIf } from '../tour/anchors'
import { Icon } from '../ui/Icon'
import { IconButton } from '../ui/IconButton'
import { Spinner } from '../ui/Spinner'
import { Tooltip } from '../ui/Tooltip'
import type { HeaderAction } from './types'
import { headerIconClass, headerIcon, placementOf, useHeaderIconSize } from './header-icon'
import { useLayoutCapabilities } from './use-layout-capabilities'

/**
 * The one header anatomy the three regions share — `SidebarHeader`, `PageHeader` and the
 * `Aside`'s header all draw their top row with this, so they line up across the screen:
 *
 *   [leading] [title] [title-adjacent] ··················· [actions] [⋯] [trailing]
 *
 * Same height, same button size, same `placement` rules, same `⋯`. What differs is only what
 * the region *is*: the page's title is its `<h1>` and set larger, and the page puts labels on its
 * buttons where a narrow column has room for glyphs only. Anything a region adds below the row
 * (breadcrumbs, a compact bottom bar) belongs to that region, not here.
 */
export type HeaderRegion = 'sidebar' | 'page' | 'aside'

const s = {
  // One height for all three, so the rows share a top and a bottom edge and a hairline under one
  // continues under the next. A phone gets the taller 56 the 40px touch targets need.
  row: (region: HeaderRegion) =>
    cn('flex items-center gap-2 h-14 md:h-12 min-w-0 shrink-0', region === 'page' ? 'px-4 md:px-6' : 'px-3'),
  lead: 'flex min-w-0 flex-1 items-center gap-2',
  title: (region: HeaderRegion) =>
    cn(
      'min-w-0 truncate font-bold tracking-tight text-foreground',
      // 17px on a phone (iOS's own navigation-bar title), 16 where the pointer is a mouse. The
      // page's is the document heading, so it keeps the larger size at every width.
      region === 'page' ? 'text-[22px]' : 'text-[1.0625rem] md:text-base'
    ),
  actions: 'flex items-center gap-1 shrink-0',
  labelled:
    'h-10 md:h-8 px-3.5 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-sm font-medium transition-colors duration-base shrink-0 cursor-pointer tap-target',
  // A text-only action in a column's header: a glyph-sized ghost, not a filled button the width
  // of the column.
  text: 'h-10 md:h-8 px-2.5 rounded-md text-[13px] md:text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors duration-fast shrink-0 cursor-pointer tap-target',
  // A text-only action beside the title: an outlined chip, quieter than the filled button.
  adjacentLabel:
    'h-8 md:h-7 px-2.5 rounded-md text-xs font-medium border border-border-strong text-muted-foreground hover:bg-muted hover:text-foreground transition-colors duration-fast shrink-0 cursor-pointer tap-target',
  // Spinner's arcs default to the primary, which vanishes on a solid `bg-primary` button — match the button's own ink instead.
  spinner: 'border-t-current border-e-current',
  moreItem: 'gap-2',
}

const hasModifier = (a: HeaderAction, m: NonNullable<HeaderAction['modifiers']>[number]) =>
  a.modifiers?.includes(m) ?? false

interface HeaderActionButtonProps {
  action: HeaderAction
  /**
   * Draw an action that has a label as a labelled button. Only the page's header does — a
   * sidebar or an aside is a narrow column, so there the label names the glyph (aria-label and
   * tooltip) instead of taking room beside it.
   */
  labels?: boolean
  /** Beside the title rather than in the trailing row: a text action is an outlined chip. */
  adjacent?: boolean
  /** Which header draws it, for its Quick help anchor (`page-action:<name>`, RFC 0126). */
  region?: HeaderRegion
}

/** One header action, drawn the same way in every header. */
export function HeaderActionButton({
  action,
  labels = false,
  adjacent = false,
  region = 'page',
}: HeaderActionButtonProps) {
  const iconSize = useHeaderIconSize()
  if (action.custom) return <>{action.custom}</>
  const tour = { ...tourAnchor.action(region, action.name), ...tourNoClickIf(hasModifier(action, 'danger')) }

  const loading = action.loading ?? false
  const disabled = loading || (action.disabled ?? false)
  const accent = hasModifier(action, 'accent')
  const tip = action.tooltip ?? action.label

  // A labelled button: the page's, or any action with no glyph to show instead.
  if (!action.icon || (labels && action.label && !adjacent)) {
    const className = adjacent ? s.adjacentLabel : labels ? s.labelled : s.text
    const content = (
      <>
        {loading && <Spinner size="sm" className={s.spinner} aria-hidden="true" />}
        {action.label}
      </>
    )
    if (action.href) {
      return (
        <a href={action.href} className={className} aria-label={action.label ?? action.tooltip} {...tour}>
          {content}
        </a>
      )
    }
    return (
      <Button
        unstyled
        type="button"
        name={action.name}
        onClick={action.handler}
        className={className}
        {...tour}
        startIcon={loading ? undefined : action.icon}
        disabled={disabled}
      >
        {content}
      </Button>
    )
  }

  const className = headerIcon(hasModifier(action, 'danger'), accent || hasModifier(action, 'circle'), accent)
  const el = action.href ? (
    <a href={action.href} aria-label={action.label ?? action.tooltip} className={className} {...tour}>
      <Icon icon={action.icon} size={iconSize} aria-hidden />
    </a>
  ) : (
    <IconButton
      type="button"
      name={action.name}
      aria-label={action.label ?? action.tooltip}
      onClick={action.handler}
      className={className}
      {...tour}
      icon={action.icon}
      iconSize={iconSize}
      disabled={disabled}
    />
  )
  return tip ? (
    <Tooltip content={tip} side="bottom" sideOffset={6}>
      {el}
    </Tooltip>
  ) : (
    el
  )
}

/** ⋯ menu holding the actions that don't get a button of their own. */
export function HeaderOverflowMenu({ actions, region = 'page' }: { actions: HeaderAction[]; region?: HeaderRegion }) {
  const iconSize = useHeaderIconSize()
  if (actions.length === 0) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton
          type="button"
          aria-label={kitMessages().layout.moreActions}
          {...tourAnchor.actionsMore(region)}
          className={headerIconClass()}
          icon={MoreHoriz}
          iconSize={iconSize}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={6}>
        {actions.map((action, i) => (
          <DropdownMenuItem
            key={action.name ?? action.label ?? i}
            className={s.moreItem}
            destructive={hasModifier(action, 'danger')}
            {...tourAnchor.action(region, action.name)}
            disabled={action.loading || action.disabled}
            onSelect={action.handler}
          >
            {action.icon && <Icon icon={action.icon} size="sm" aria-hidden />}
            {action.label ?? action.tooltip}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

interface HeaderRowProps {
  region: HeaderRegion
  title?: string
  /** Page only: the title is the document's `<h1>`. The columns' titles are plain text. */
  titleAs?: 'h1' | 'span'
  /** e.g. the sidebar's large-title fade, driven by a CSS custom property. */
  titleStyle?: CSSProperties
  /** Makes the title a link to this in-app path (e.g. a project name that goes to its dashboard). */
  titleTo?: string
  /** Before the title — a back or menu button, a picker, an avatar. */
  leading?: ReactNode
  actions?: HeaderAction[]
  /** Draw labelled actions as labelled buttons (the page). See `HeaderActionButton`. */
  labels?: boolean
  /**
   * Compact page: its primary actions have moved to the bottom bar, so everything else left in
   * the row folds into the `⋯` rather than crowding a phone-width title.
   */
  foldIntoOverflow?: boolean
  /** Region chrome after the actions — the Aside's pin and close. */
  trailing?: ReactNode
}

export function HeaderRow({
  region,
  title,
  titleAs = 'span',
  titleStyle,
  titleTo,
  leading,
  actions = [],
  labels = false,
  foldIntoOverflow = false,
  trailing,
}: HeaderRowProps) {
  const { navLeadingDrawer: compact } = useLayoutCapabilities()
  const Title = titleAs

  const shown = actions.filter((a) => !(compact && hasModifier(a, 'desktop-only')))
  const before = shown.filter((a) => hasModifier(a, 'adjacent-prev'))
  const after = shown.filter((a) => hasModifier(a, 'title-adjacent'))
  const row = shown.filter((a) => !hasModifier(a, 'adjacent-prev') && !hasModifier(a, 'title-adjacent'))
  const primary = row.filter((a) => placementOf(a) === 'primary')
  const secondary = row.filter((a) => placementOf(a) === 'secondary')
  const overflow = row.filter((a) => placementOf(a) === 'overflow')

  // Secondary first, primary last — the one closest to the corner is the one the surface is for.
  const buttons = foldIntoOverflow ? [] : [...secondary, ...primary]
  const menu = foldIntoOverflow ? [...secondary, ...overflow] : overflow
  const keyOf = (a: HeaderAction, i: number) => a.name ?? a.label ?? i

  return (
    <div className={s.row(region)} data-part="row">
      <div className={s.lead} data-part="lead">
        {leading}
        {before.map((a, i) => (
          <HeaderActionButton key={keyOf(a, i)} action={a} region={region} adjacent />
        ))}
        {title && (
          <Title className={s.title(region)} style={titleStyle} data-part="title">
            {titleTo ? <Link to={titleTo}>{title}</Link> : title}
          </Title>
        )}
        {after.map((a, i) => (
          <HeaderActionButton key={keyOf(a, i)} action={a} region={region} adjacent />
        ))}
      </div>
      {(buttons.length > 0 || menu.length > 0 || trailing) && (
        <div className={s.actions} data-part="actions">
          {buttons.map((a, i) => (
            <HeaderActionButton key={keyOf(a, i)} action={a} region={region} labels={labels} />
          ))}
          <HeaderOverflowMenu actions={menu} region={region} />
          {trailing}
        </div>
      )}
    </div>
  )
}
