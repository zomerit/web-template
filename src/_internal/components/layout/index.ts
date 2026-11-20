export * from './Aside'
export * from './ConnectivityGate'
export * from './HeaderBar'
export * from './HeaderNav'
export * from './Inspector'
export * from './Layout'
export * from './LayoutContext'
export * from './Main'
export * from './NavPanel'
export { navPanelItemClass, navPanelItemIconSize, navPanelItemLabelClass } from './nav-panel-item'
export * from './NavRibbon'
export { NotificationArea } from './notifications/NotificationArea'
export { NotificationSurface } from './notifications/NotificationSurface'
export { useNotification } from './notifications/use-notification'
export * from './NotFoundPage'
export * from './Page'
export * from './PublicPage'
export * from './PageHeader'
export * from './PageSkeleton'
export * from './RouteErrorBoundary'
export * from './Sidebar'
export * from './SidebarHeader'
export * from './UserMenu'
export * from './UserMenuBuild'
export { useLayoutCapabilities } from './use-layout-capabilities'
export { useSafeTopBand } from './use-safe-top-band'
export { partitionNav } from './lib'
export type { AsideMode, HeaderActionMode, LayoutCapabilities } from './use-layout-capabilities'
export type { NavPartition, SidebarCompact } from './lib'
export type { SheetDetent } from '../ui/Dialog'
export type {
  ActionModifier,
  ActionPlacement,
  ActionRole,
  AskEntry,
  Breadcrumb,
  HeaderAction,
  NavItem,
  NavItemModifier,
  NavMode,
  SidebarTab,
  UserMenuIdentity,
  UserMenuItem,
} from './types'
// NavSidebar is intentionally not exported — it is an internal layout component
