import { NavLink } from 'react-router-dom'
import { cn, kitMessages } from '@internal/lib'
import { Icon, Tooltip } from '../ui'
import type { NavItem } from './types'
import { tourAnchor } from '../tour/anchors'

/**
 * App navigation rendered inline in the {@link HeaderBar} (see RFC 0013). Used by
 * apps that opt into `navMode="header"` — the nav lives in the top chrome instead
 * of a left ribbon/sidebar, so the whole content area is free.
 *
 * Each item is a compact icon button; the active item additionally shows its label
 * (icon + title), inactive items are icon-only with a tooltip. With `labels="all"` every
 * item shows its label from `md` up, and none needs a tooltip. Styled for the
 * near-black header chrome (light-on-dark in both themes), not page content — one
 * of the documented exceptions to the semantic-token rule, matching HeaderBar.
 *
 * At compact width every item is icon-only (the active one is highlighted, its label hidden), so the
 * sections stay one tap away without a hamburger.
 *
 * NavLinks match by prefix (no `end`) so an item stays active — and keeps showing
 * its label — on nested routes (e.g. `/explorer` while on `/explorer/plan`). Since
 * the label is what distinguishes the active item here, exact matching would drop
 * it the moment a section redirects to a child route. This assumes no nav href is a
 * prefix of another; add `end` per-item if that ever changes.
 */

const s = {
  root: 'flex items-center gap-0.5 shrink-0',
  link: (active: boolean) =>
    cn(
      'flex items-center gap-1.5 h-9 px-2 md:px-2.5 rounded-md text-[13px] font-medium transition-colors duration-fast whitespace-nowrap cursor-pointer',
      active
        ? 'bg-surface-inverted-active text-surface-inverted-foreground'
        : 'text-surface-inverted-muted-foreground hover:bg-surface-inverted-hover hover:text-surface-inverted-foreground'
    ),
  label: 'leading-none',
}

interface HeaderNavProps {
  navItems: NavItem[]
  /** Which items show their label from `md` up: only the active one (default), or all of them. */
  labels?: 'active' | 'all'
}

export function HeaderNav({ navItems, labels = 'active' }: HeaderNavProps) {
  return (
    <nav className={s.root} aria-label={kitMessages().layout.sections} data-component="HeaderNav">
      {navItems.map(({ icon, label, href }) => (
        <NavLink key={href} to={href} aria-label={label} {...tourAnchor.nav(href)}>
          {({ isActive }) =>
            isActive || labels === 'all' ? (
              <span className={s.link(isActive)}>
                <Icon icon={icon} size="md" />
                <span className={cn(s.label, 'hidden md:inline')}>{label}</span>
              </span>
            ) : (
              <Tooltip content={label} side="bottom">
                <span className={s.link(false)}>
                  <Icon icon={icon} size="md" />
                </span>
              </Tooltip>
            )
          }
        </NavLink>
      ))}
    </nav>
  )
}
