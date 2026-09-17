import { useLayoutClass } from '@internal/lib'
import type { SidebarCompact } from './lib'

export type AsideMode = 'pinned' | 'overlay' | 'sheet'
export type HeaderActionMode = 'inline' | 'bottom-bar'

export type LayoutCapabilities = {
  canPinAside: boolean
  asideMode: AsideMode
  /**
   * Where the contextual Sidebar lives: beside Main (`column`, regular width), over it as a
   * dismissible drawer, or as the whole content region (`screen` — a list/detail stack, chosen
   * by the `--nav-sidebar-compact` token or a page's `<Sidebar compact>`).
   */
  sidebarMode: 'column' | 'drawer' | 'screen'
  navPresentation: 'rail' | 'bar' // NB: not the shell's NavMode ('ribbon'|'sidebar')
  navLeadingDrawer: boolean
  primaryNavCount: number
  headerActionMode: HeaderActionMode
}

const PRIMARY_NAV_COUNT = 4

/**
 * Pure derivation of viewport size class into product policy. Every consumer
 * passes only what it has — `asidePinned` is the user's persisted preference
 * (honoured at regular width, forced off at compact), `sidebarCompact` the
 * app/page choice of compact Sidebar presentation, which only `Layout` acts on.
 * No `navMode` needed: the shell's ribbon-vs-sidebar choice doesn't change these
 * capabilities, so Aside/PageHeader can call this with no threading.
 */
export function useLayoutCapabilities(
  opts: { asidePinned?: boolean; sidebarCompact?: SidebarCompact } = {}
): LayoutCapabilities {
  const { asidePinned = false, sidebarCompact = 'drawer' } = opts
  const { widthClass } = useLayoutClass()
  const compact = widthClass === 'compact'

  return {
    canPinAside: !compact,
    asideMode: compact ? 'sheet' : asidePinned ? 'pinned' : 'overlay',
    sidebarMode: compact ? sidebarCompact : 'column',
    navPresentation: compact ? 'bar' : 'rail',
    navLeadingDrawer: compact,
    primaryNavCount: PRIMARY_NAV_COUNT,
    headerActionMode: compact ? 'bottom-bar' : 'inline',
  }
}
