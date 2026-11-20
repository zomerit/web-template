import { cn } from '@internal/lib'
import type { AppIcon } from '@internal/ui/icons'
import { type ReactNode } from 'react'
import { Icon, IconButton } from '../ui'

/**
 * Always-on, app-level header bar (see RFC 0013).
 *
 * - Fixed 48px height, spans the full shell width, sits above the nav surface
 *   so it is present regardless of nav mode.
 * - Intentionally near-black in both themes — app chrome, not page content.
 *   This is one of the documented exceptions to the semantic-token rule.
 *   `className` replaces the default chrome (near-black background + bottom
 *   border) with app-supplied classes — any per-app identity color. A colorful
 *   bar usually needs no border; add your own border classes if you want one
 *   (typically the same color as the background). Keep the background dark:
 *   the light-on-dark contract HeaderNav and header children rely on is not
 *   adjustable.
 * - Always shows an icon on the left; arbitrary `children` carry app-level
 *   state and actions to its right.
 *
 * App-specific content (project name, preview button, …) is composed by the
 * app and passed in as `children` — never baked into the primitive.
 */

const s = {
  root: 'flex items-center gap-3 h-12 shrink-0 px-3 text-surface-inverted-foreground',
  chrome: 'bg-surface-inverted border-b border-surface-inverted-border',
  icon: 'shrink-0 flex items-center justify-center w-8 h-8 rounded-md text-surface-inverted-foreground',
  iconButton:
    'hit-area shrink-0 flex items-center justify-center w-8 h-8 rounded-md text-surface-inverted-foreground hover:bg-surface-inverted-hover transition-colors cursor-pointer',
  body: 'flex items-center gap-3 flex-1 min-w-0',
}

interface HeaderBarProps {
  /** Icon shown on the far left — optional. */
  icon?: AppIcon
  /** Optional click handler that turns the left icon into a button. */
  onIconClick?: () => void
  iconLabel?: string
  /**
   * Custom chrome classes (background, and border if wanted). When set, the
   * default `bg-surface-inverted border-b border-surface-inverted-border` chrome is dropped entirely
   * and these classes own the bar's look. Must stay a dark, light-on-dark tone.
   */
  className?: string
  children?: ReactNode
}

export function HeaderBar({ icon, onIconClick, iconLabel, className, children }: HeaderBarProps) {
  return (
    <header className={cn(s.root, className || s.chrome)} data-component="HeaderBar">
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
