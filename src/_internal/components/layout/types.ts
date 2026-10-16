import { type ComponentType, type ReactNode } from 'react'
import type { AppIcon } from '@internal/ui/icons'
export type NavItemModifier = 'desktop-only' | 'primary' | 'overflow' | 'user-menu'

/**
 * How an action *looks*, never where it goes — that axis is `placement`, and it is the only
 * one. `'overflow'` used to live here too, which meant PageHeader read `placement` while
 * SidebarHeader read `modifiers`: the same action declared the same way behaved differently in
 * the two headers, and the one that was ignored rendered as a second visible button.
 *
 * - `danger`        — destructive tint.
 * - `circle`        — a neutral filled disc (`bg-muted`) instead of a bare glyph.
 * - `accent`        — a filled disc in the theme accent (`bg-primary`), for the one action a
 *                     surface exists to invite: "add a topic", "new contact". Implies `circle`.
 * - `desktop-only`  — hidden at compact width.
 * - `title-adjacent` / `adjacent-prev` — PageHeader only: sits beside the title, not in the
 *                     trailing action row.
 * - `inline`        — PageHeader only: a `primary` action's compact bottom-bar button is as wide as
 *                     its label and sits at the bar's right, instead of filling the bar.
 * - `compact-hide-disabled` — PageHeader only: a `primary` action is left out of the compact
 *                     bottom bar while it is `disabled`, so the bar only shows when it can act.
 */
export type ActionModifier =
  | 'desktop-only'
  | 'danger'
  | 'circle'
  | 'accent'
  | 'title-adjacent'
  | 'adjacent-prev'
  | 'inline'
  | 'compact-hide-disabled'

/**
 * Where an action goes (RFC 0030 §7) — honoured identically by `PageHeader` and
 * `SidebarHeader`. Defaults to `'secondary'`.
 *
 * - `primary`   — the surface's main action. PageHeader gives it a filled button, and at
 *                 compact width moves it to the bottom bar; SidebarHeader, which has no bottom
 *                 bar, keeps it last in the header row.
 * - `secondary` — an ordinary header button.
 * - `overflow`  — inside the `⋯` menu, never a button.
 */
export type ActionPlacement = 'primary' | 'secondary' | 'overflow'
/** Footer-only role consumed by sheet/dialog footers, not PageHeader. */
export type ActionRole = 'confirm' | 'cancel'

export interface HeaderAction {
  name?: string
  label?: string
  tooltip?: string
  icon?: AppIcon
  href?: string
  /** How it looks. Never where it goes — see `placement`. */
  modifiers?: ActionModifier[]
  /** Where it goes (RFC 0030 §7). Defaults to 'secondary' in header context. */
  placement?: ActionPlacement
  /** Sheet/dialog footer only. */
  role?: ActionRole
  custom?: ReactNode
  handler?: () => void
  loading?: boolean
  /** Renders the action inert without the loading semantics (e.g. nothing to act on yet). */
  disabled?: boolean
}

/**
 * The app's Ask entry (its AI assistant): the first nav item on a desktop, a round floating
 * button on a phone. The kit draws the entry and the layer it opens (`Layout`'s `askPanel`);
 * the app owns what is inside the panel.
 */
export interface AskEntry {
  label: string
  icon: AppIcon
  open: boolean
  onOpenChange: (open: boolean) => void
  /**
   * Whether the kit draws the entry (the nav item, the floating button). `false` draws only the
   * layer, for an app that opens it from its own controls. Default `true`.
   */
  entry?: boolean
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
