import { type ReactNode } from 'react'
import { cn } from '@internal/lib'
import { Button } from '../ui/Button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../ui/DropdownMenu'
import { Icon } from '../ui/Icon'
import { IconButton } from '../ui/IconButton'
import { Tooltip } from '../ui/Tooltip'
import type { HeaderAction } from './types'
import { MoreHoriz } from '@internal/ui/icons'
import { useLayoutCapabilities } from './use-layout-capabilities'

const s = {
  // Transparent and blurred, floating over the list rather than sitting on a plate above it —
  // so a couple of rows stay readable, softened, behind the title. The hairline only appears
  // once there is something scrolled under it (--sb-title-progress, written by <Sidebar>).
  root: cn(
    'absolute inset-x-0 top-0 z-10 flex shrink-0 items-center gap-2 px-3 pt-3 pb-2',
    'bg-surface-sunken/72 dark:bg-surface/72 backdrop-blur-xl backdrop-saturate-150 border-b',
    '[@media(prefers-reduced-transparency:reduce)]:bg-surface-sunken',
    '[@media(prefers-reduced-transparency:reduce)]:dark:bg-surface',
    '[@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none'
  ),
  // In flow instead of floating — for a `<Sidebar scrollable={false}>`, which owns its own
  // scrolling (or none) and so has nothing to pass behind the header.
  rootStatic: 'flex shrink-0 items-center gap-2 px-3 pt-3 pb-2 bg-surface-sunken dark:bg-surface',
  // 17px on a phone (iOS's own navigation-bar title), back to 16 where the pointer is a mouse.
  title: 'flex-1 text-[1.0625rem] md:text-base font-bold text-foreground tracking-tight truncate',
  actions: 'flex items-center gap-0.5 shrink-0',
  // A 36px target on touch — 28 is a mouse size, and these sit in the corner a thumb reaches
  // for. `active:` paints *while* the finger is down (see .tap-target).
  action: (danger: boolean, circle: boolean) =>
    cn(
      'flex items-center justify-center w-9 h-9 md:w-7 md:h-7 cursor-pointer tap-target',
      'transition-[background-color,color,transform] duration-150 active:scale-[0.88]',
      circle
        ? 'rounded-full bg-muted text-foreground hover:bg-border active:bg-border-strong'
        : cn(
            'rounded-lg md:rounded-md active:bg-muted',
            danger
              ? 'text-destructive hover:bg-destructive-subtle hover:text-destructive-subtle-foreground active:bg-destructive-subtle'
              : 'text-muted-foreground hover:text-foreground'
          )
    ),
  moreItem: 'flex items-center gap-2',
}

function HeaderActionEl({ action, iconSize }: { action: HeaderAction; iconSize: 'md' | 'lg' }) {
  if (action.custom) return <>{action.custom}</>

  const isDanger = action.modifiers?.includes('danger') ?? false
  const isCircle = action.modifiers?.includes('circle') ?? false
  const isDesktopOnly = action.modifiers?.includes('desktop-only') ?? false
  const tooltipContent = action.tooltip ?? action.label
  const className = cn(s.action(isDanger, isCircle), isDesktopOnly && 'hidden md:flex')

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
}

export function SidebarHeader({
  title,
  actions,
  leading,
  titleFollowsScroll = false,
  floating = true,
}: SidebarHeaderProps) {
  const { navLeadingDrawer: compact } = useLayoutCapabilities()
  const overflowHeaderActions = actions?.filter((a) => a.modifiers?.includes('overflow')) ?? []
  const primaryHeaderActions = actions?.filter((a) => !a.modifiers?.includes('overflow')) ?? []
  const iconSize = compact ? 'lg' : 'md'

  return (
    <div
      className={floating ? s.root : s.rootStatic}
      data-component="SidebarHeader"
      style={
        floating
          ? {
              borderBottomColor:
                'color-mix(in srgb, var(--color-border) calc(var(--sb-title-progress, 0) * 100%), transparent)',
            }
          : undefined
      }
    >
      {leading}
      <span
        className={s.title}
        data-part="title"
        style={titleFollowsScroll ? { opacity: 'var(--sb-title-progress, 1)' } : undefined}
      >
        {title}
      </span>

      {(primaryHeaderActions.length > 0 || overflowHeaderActions.length > 0) && (
        <div className={s.actions} data-part="actions">
          {primaryHeaderActions.map((action, i) => (
            <HeaderActionEl key={action.name ?? action.label ?? i} action={action} iconSize={iconSize} />
          ))}

          {overflowHeaderActions.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <IconButton
                  type="button"
                  aria-label="More actions"
                  className={s.action(false, false)}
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
