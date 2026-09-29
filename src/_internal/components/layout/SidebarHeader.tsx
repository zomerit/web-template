import { type ReactNode } from 'react'
import { cn } from '@internal/lib'
import { Button } from '../ui/Button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../ui/DropdownMenu'
import { Icon } from '../ui/Icon'
import { IconButton } from '../ui/IconButton'
import { Tooltip } from '../ui/Tooltip'
import type { ActionPlacement, HeaderAction } from './types'
import { MoreHoriz } from '@internal/ui/icons'
import { useLayoutCapabilities } from './use-layout-capabilities'
import { useSafeTopBand } from './use-safe-top-band'

const s = {
  /**
   * Floating over the list rather than sitting on a plate above it, so a couple of rows stay
   * readable behind the title, and the large title dissolves into it on the way past.
   *
   * At compact width the sidebar is the whole screen (NavSidebar `fluid`) and the header runs
   * into the status-bar band, so it is a scrim, not glass: the page's own surface, solid through
   * the band (`--safe-top`) and fading to nothing at the header's bottom edge. Rows scrolling up
   * dissolve into it and the band reads as part of the page rather than a strip laid over it.
   * No line there — it would cut the fade in two.
   *
   * At regular width it stays glass, and a hairline appears once there *is* something scrolled
   * under it (`--sb-title-progress`, written by `<Sidebar>`), setting the header off from the
   * column beside it. The tint is the sidebar's own surface at 70%, never a second colour: a
   * header a shade off the list behind it doesn't read as glass, it reads as a grey band the
   * blur smears into a gradient. That is also why there is no `backdrop-saturate` here —
   * saturating a near-grey backdrop pushes a hue out of it that belongs to nothing on screen.
   */
  root: (compact: boolean) =>
    cn(
      'absolute inset-x-0 top-0 z-10 flex shrink-0 items-center gap-2 px-3 pt-3 pb-2',
      compact
        ? 'bg-[linear-gradient(to_bottom,var(--color-surface)_var(--safe-top,0px),transparent)]'
        : 'border-b backdrop-blur-xl bg-surface-sunken/70 dark:bg-surface/70',
      compact
        ? '[@media(prefers-reduced-transparency:reduce)]:bg-surface'
        : '[@media(prefers-reduced-transparency:reduce)]:bg-surface-sunken [@media(prefers-reduced-transparency:reduce)]:dark:bg-surface',
      '[@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none'
    ),
  // In flow instead of floating — for a `<Sidebar scrollable={false}>`, which owns its own
  // scrolling (or none) and so has nothing to pass behind the header.
  rootStatic: (compact: boolean) =>
    cn('flex shrink-0 items-center gap-2 px-3 pt-3 pb-2', compact ? 'bg-surface' : 'bg-surface-sunken dark:bg-surface'),
  // 17px on a phone (iOS's own navigation-bar title), back to 16 where the pointer is a mouse.
  title: 'flex-1 text-[1.0625rem] md:text-base font-bold text-foreground tracking-tight truncate',
  actions: 'flex items-center gap-0.5 shrink-0',
  // A 40px target on touch — 28 is a mouse size, and these sit in the top corner, the part of
  // a phone a thumb reaches for worst. `active:` paints a filled disc *while* the finger is
  // down (see `.tap-target`), which is the whole of what makes a native button feel answered.
  action: (danger: boolean, circle: boolean, accent: boolean) =>
    cn(
      'hit-area flex items-center justify-center w-10 h-10 md:w-7 md:h-7 cursor-pointer tap-target',
      'transition-[background-color,color,transform] duration-150 active:scale-[0.86]',
      // `accent` is the one action the surface exists to invite, so it carries the theme's fill
      // rather than a glyph the eye has to find. Its ink is `primary-foreground`, never
      // `text-primary` — that would be the accent on top of itself.
      accent
        ? 'rounded-full bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-hover'
        : circle
          ? 'rounded-full bg-muted text-foreground hover:bg-border active:bg-border-strong'
          : cn(
              // On a phone a bare glyph has no visible edge, so it sits on a soft `muted` disc
              // (the `circle` fill) that marks the target without shouting. Gone where the
              // pointer is a mouse.
              'rounded-full md:rounded-md max-md:bg-muted active:bg-border',
              danger
                ? 'text-destructive hover:bg-destructive-subtle hover:text-destructive-subtle-foreground active:bg-destructive-subtle'
                : 'text-muted-foreground hover:text-foreground active:text-foreground'
            )
    ),
  moreItem: 'flex items-center gap-2',
}

const placementOf = (a: HeaderAction): ActionPlacement => a.placement ?? 'secondary'

function HeaderActionEl({ action, iconSize }: { action: HeaderAction; iconSize: 'md' | 'lg' }) {
  if (action.custom) return <>{action.custom}</>

  const isDanger = action.modifiers?.includes('danger') ?? false
  const isAccent = action.modifiers?.includes('accent') ?? false
  const isCircle = isAccent || (action.modifiers?.includes('circle') ?? false)
  const isDesktopOnly = action.modifiers?.includes('desktop-only') ?? false
  const tooltipContent = action.tooltip ?? action.label
  const className = cn(s.action(isDanger, isCircle, isAccent), isDesktopOnly && 'hidden md:flex')

  const inner: ReactNode = action.icon ? (
    <Icon icon={action.icon} size={iconSize} aria-hidden />
  ) : (
    <span className="text-[13px] md:text-[11px] font-medium">{action.label}</span>
  )

  const el = action.href ? (
    <a href={action.href} aria-label={action.label} className={className}>
      {inner}
    </a>
  ) : action.icon ? (
    <IconButton
      type="button"
      name={action.name}
      aria-label={action.label}
      onClick={action.handler}
      className={className}
      icon={action.icon}
      iconSize={iconSize}
    />
  ) : (
    <Button
      unstyled
      type="button"
      name={action.name}
      aria-label={action.label}
      onClick={action.handler}
      className={className}
    >
      {inner}
    </Button>
  )

  if (tooltipContent) {
    return (
      <Tooltip content={tooltipContent} side="bottom" sideOffset={6}>
        {el}
      </Tooltip>
    )
  }

  return el
}

interface SidebarHeaderProps {
  title: string
  actions?: HeaderAction[]
  /** Rendered before the title — a back affordance, a picker, an avatar. */
  leading?: ReactNode
  /**
   * The title is the collapsed half of a large-title pair: hidden at rest, fading in as the
   * large title below scrolls up behind this bar. Driven entirely by `--sb-title-progress`,
   * which `<Sidebar>` writes on the surface around us — no re-render per scroll frame.
   */
  titleFollowsScroll?: boolean
  /** False for a `<Sidebar scrollable={false}>`: nothing scrolls past, so nothing floats. */
  floating?: boolean
  /**
   * The header is the top of the app on this screen — a screen-mode sidebar with no HeaderBar
   * over it — so it runs its own material into the status-bar band instead of letting the shell
   * fill it (see `useSafeTopBand`). `<Sidebar>` decides; the header never guesses.
   */
  ownsSafeTop?: boolean
}

export function SidebarHeader({
  title,
  actions,
  leading,
  titleFollowsScroll = false,
  floating = true,
  ownsSafeTop = false,
}: SidebarHeaderProps) {
  const { navLeadingDrawer: compact } = useLayoutCapabilities()
  useSafeTopBand(ownsSafeTop)
  // The same `placement` axis PageHeader reads — the sidebar header simply has no bottom bar to
  // move a primary action to, so it keeps it last in the row instead. Anything that does not
  // say lands in `secondary`, which is what every unannotated action already rendered as.
  const overflowHeaderActions = actions?.filter((a) => placementOf(a) === 'overflow') ?? []
  const secondaryHeaderActions = actions?.filter((a) => placementOf(a) === 'secondary') ?? []
  const primaryHeaderActions = actions?.filter((a) => placementOf(a) === 'primary') ?? []
  const rowActions = [...secondaryHeaderActions, ...primaryHeaderActions]
  const iconSize = compact ? 'lg' : 'md'

  return (
    <div
      className={cn(
        floating ? s.root(compact) : s.rootStatic(compact),
        // Material all the way to the top edge: the rows pass up through the band and fade into
        // it, which is the whole reason this header can own it. The padding keeps the title and the
        // actions clear of the clock. `<Sidebar>` measures the taller bar, so the list follows.
        ownsSafeTop && 'pt-[calc(0.75rem+var(--safe-top))]'
      )}
      data-component="SidebarHeader"
      style={
        floating && !compact
          ? {
              borderBottomColor:
                'color-mix(in srgb, var(--color-border) calc(var(--sb-title-progress, 0) * 100%), transparent)',
            }
          : undefined
      }
    >
      {leading}
      {title && (
        <span
          className={s.title}
          data-part="title"
          // Fallback 0, not 1: at rest the large title below carries the name, and until the
          // first scroll frame writes the property this is the only value there is.
          style={titleFollowsScroll ? { opacity: 'var(--sb-title-progress, 0)' } : undefined}
        >
          {title}
        </span>
      )}

      {(rowActions.length > 0 || overflowHeaderActions.length > 0) && (
        <div className={s.actions} data-part="actions">
          {rowActions.map((action, i) => (
            <HeaderActionEl key={action.name ?? action.label ?? i} action={action} iconSize={iconSize} />
          ))}

          {overflowHeaderActions.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <IconButton
                  type="button"
                  aria-label="More actions"
                  className={s.action(false, false, false)}
                  icon={MoreHoriz}
                  iconSize={iconSize}
                />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={4}>
                {overflowHeaderActions.map((action, i) => (
                  <DropdownMenuItem
                    key={action.name ?? action.label ?? i}
                    onSelect={action.handler}
                    destructive={action.modifiers?.includes('danger')}
                  >
                    <span className={s.moreItem}>
                      {action.icon && <Icon icon={action.icon} size="sm" aria-hidden />}
                      {action.label ?? action.tooltip}
                    </span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      )}
    </div>
  )
}
