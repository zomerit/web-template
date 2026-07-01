import { type ReactNode } from 'react'
import type { AppIcon } from '@internal/ui/icons'
import { Icon, IconButton } from '../ui'

/**
 * Always-on, app-level header bar (see RFC 0013).
 *
 * - Fixed 48px height, spans the full shell width, sits above the nav surface
 *   so it is present regardless of nav mode.
 * - Intentionally near-black in both themes — app chrome, not page content.
 *   This is one of the documented exceptions to the semantic-token rule.
 * - Always shows an icon on the left; arbitrary `children` carry app-level
 *   state and actions to its right.
 *
 * App-specific content (project name, preview button, …) is composed by the
 * app and passed in as `children` — never baked into the primitive.
 */

const s = {
  root: 'flex items-center gap-3 h-12 shrink-0 px-3 bg-zinc-950 text-zinc-100 border-b border-zinc-800',
  icon: 'shrink-0 flex items-center justify-center w-8 h-8 rounded-md text-zinc-100',
  iconButton:
    'shrink-0 flex items-center justify-center w-8 h-8 rounded-md text-zinc-100 hover:bg-white/10 transition-colors cursor-pointer',
  body: 'flex items-center gap-3 flex-1 min-w-0',
}

interface HeaderBarProps {
  /** Icon shown on the far left — optional. */
  icon?: AppIcon
  /** Optional click handler that turns the left icon into a button. */
  onIconClick?: () => void
  iconLabel?: string
  children?: ReactNode
}

export function HeaderBar({ icon, onIconClick, iconLabel, children }: HeaderBarProps) {
  return (
    <header className={s.root} data-component="HeaderBar">
      {icon &&
        (onIconClick ? (
          <IconButton type="button" className={s.iconButton} onClick={onIconClick} aria-label={iconLabel} icon={icon} />
        ) : (
          <span className={s.icon} aria-hidden>
            <Icon icon={icon} size="md" />
          </span>
        ))}
      <div className={s.body}>{children}</div>
    </header>
  )
}
