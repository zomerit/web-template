import { type ReactNode } from 'react'
import { cn } from '@internal/lib'
import { Button } from '../ui/Button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../ui/DropdownMenu'
import { Icon } from '../ui/Icon'
import { IconButton } from '../ui/IconButton'
import { Tooltip } from '../ui/Tooltip'
import type { HeaderAction } from './types'
import { MoreHoriz } from '@internal/ui/icons'
const s = {
  root: 'flex shrink-0 items-center px-3 pt-3 pb-2 gap-2',
  title: 'flex-1 text-base font-bold text-zinc-900 dark:text-zinc-50 tracking-tight truncate',
  actions: 'flex items-center gap-0.5 shrink-0',
  action: (danger: boolean, circle: boolean) =>
    cn(
      'flex items-center justify-center w-7 h-7 transition-colors duration-150 cursor-pointer',
      circle
        ? 'rounded-full bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-300 dark:hover:bg-zinc-600'
        : cn(
            'rounded-md',
            danger
              ? 'text-red-400 hover:bg-red-50 dark:hover:bg-red-950 hover:text-red-600 dark:hover:text-red-400'
              : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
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
  const primaryHeaderActions = actions?.filter((a) => !a.modifiers?.includes('overflow')) ?? []
  const overflowHeaderActions = actions?.filter((a) => a.modifiers?.includes('overflow')) ?? []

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
