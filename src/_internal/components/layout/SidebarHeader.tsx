import { type ReactNode } from 'react'
import { cn } from '@internal/lib'
import { Button } from '../ui/Button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../ui/DropdownMenu'
import { Icon } from '../ui/Icon'
import { IconButton } from '../ui/IconButton'
import { Tooltip } from '../ui/Tooltip'
import type { HeaderAction } from './types'
import { Close, MoreHoriz } from '@internal/ui/icons'
import { useLayout } from './LayoutContext'
const s = {
  root: 'flex shrink-0 items-center px-3 pt-3 pb-2 gap-2',
  title: 'flex-1 text-base font-bold text-foreground tracking-tight truncate',
  actions: 'flex items-center gap-0.5 shrink-0',
  action: (danger: boolean, circle: boolean) =>
    cn(
      'flex items-center justify-center w-7 h-7 transition-colors duration-150 cursor-pointer',
      circle
        ? 'rounded-full bg-muted text-foreground hover:bg-border'
        : cn(
            'rounded-md',
            danger
              ? 'text-destructive hover:bg-destructive-subtle hover:text-destructive-subtle-foreground'
              : 'text-muted-foreground hover:text-foreground'
          )
    ),
  moreItem: 'flex items-center gap-2',
}

function HeaderActionEl({ action }: { action: HeaderAction }) {
  if (action.custom) return <>{action.custom}</>

  const isDanger = action.modifiers?.includes('danger') ?? false
  const isCircle = action.modifiers?.includes('circle') ?? false
  const isDesktopOnly = action.modifiers?.includes('desktop-only') ?? false
  const tooltipContent = action.tooltip ?? action.label
  const className = cn(s.action(isDanger, isCircle), isDesktopOnly && 'hidden md:flex')

  const inner: ReactNode = action.icon ? (
    <Icon icon={action.icon} size="md" aria-hidden />
  ) : (
    <span className="text-[11px] font-medium">{action.label}</span>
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
      iconSize="md"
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
}

export function SidebarHeader({ title, actions, leading }: SidebarHeaderProps) {
  const { isSidebarScreenOpen, setNavDrawerOpen } = useLayout()
  const overflowHeaderActions = actions?.filter((a) => a.modifiers?.includes('overflow')) ?? []

  // As a screen there is no scrim to tap, and a sidebar the user only browsed (no pick) would
  // otherwise be escapable by Back alone. The drawer needs no such button — tapping Main is it.
  const closeScreenAction: HeaderAction[] = isSidebarScreenOpen
    ? [{ name: 'close-sidebar', icon: Close, label: 'Close sidebar', handler: () => setNavDrawerOpen(false) }]
    : []
  const primaryHeaderActions = [
    ...(actions?.filter((a) => !a.modifiers?.includes('overflow')) ?? []),
    ...closeScreenAction,
  ]

  return (
    <div className={s.root} data-component="SidebarHeader">
      {leading}
      <span className={s.title}>{title}</span>

      {(primaryHeaderActions.length > 0 || overflowHeaderActions.length > 0) && (
        <div className={s.actions}>
          {primaryHeaderActions.map((action, i) => (
            <HeaderActionEl key={action.name ?? action.label ?? i} action={action} />
          ))}

          {overflowHeaderActions.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <IconButton
                  type="button"
                  aria-label="More actions"
                  className={s.action(false, false)}
                  icon={MoreHoriz}
                  iconSize="md"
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
