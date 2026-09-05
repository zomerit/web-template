import { type ComponentType, type ReactNode } from 'react'
import type { AppIcon } from '@internal/ui/icons'
export type NavItemModifier = 'desktop-only' | 'primary' | 'overflow' | 'user-menu'

export type ActionModifier = 'desktop-only' | 'danger' | 'overflow' | 'circle' | 'title-adjacent' | 'adjacent-prev'

/** Semantic placement of a header/footer action (RFC 0030 §7). */
export type ActionPlacement = 'primary' | 'secondary' | 'overflow'
/** Footer-only role consumed by sheet/dialog footers, not PageHeader. */
export type ActionRole = 'confirm' | 'cancel'

export interface HeaderAction {
  name?: string
  label?: string
  tooltip?: string
  icon?: AppIcon
  href?: string
  modifiers?: ActionModifier[]
  /** Adaptive placement axis (RFC 0030 §7). Defaults to 'secondary' in header context. */
  placement?: ActionPlacement
  /** Sheet/dialog footer only. */
  role?: ActionRole
  custom?: ReactNode
  handler?: () => void
  loading?: boolean
  /** Renders the action inert without the loading semantics (e.g. nothing to act on yet). */
  disabled?: boolean
}

export interface NavItem {
  icon: AppIcon
  label: string
  href: string
  group?: string
  modifiers?: readonly NavItemModifier[]
}

/**
 * A declarative entry in the managed user menu (RFC 0030 §4.1). The kit renders
 * these, merges in responsive nav overflow, and appends built-in items (theme).
 * `destructive` items (e.g. Log off) are grouped and pinned to the bottom.
 */
export interface UserMenuItem {
  label: string
  icon?: AppIcon
  href?: string
  onSelect?: () => void
  /** Items sharing a group render together; a separator divides adjacent groups. */
  group?: string
  destructive?: boolean
}

/** Identity shown on the user-menu trigger. */
export interface UserMenuIdentity {
  name?: string | null
  photoUrl?: string | null
  /** Fallback content (initials) shown when no photo is available. */
  fallback?: ReactNode
}

export interface Breadcrumb {
  label: string
  href?: string
}

export interface SidebarTab {
  id: string
  icon: ComponentType<{ className?: string }>
  label: string
  content: ReactNode
}

/**
 * How primary navigation is presented:
 * - `ribbon`  — vertical icon strip on the left (bottom bar at compact width)
 * - `sidebar` — full labelled NavPanel column on the left
 * - `header`  — nav folded into the HeaderBar (icon-only, active shows a label);
 *               the shell renders no left nav, and at compact width the header's
 *               leading Menu icon opens the NavDrawer.
 */
export type NavMode = 'ribbon' | 'sidebar' | 'header'
