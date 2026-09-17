import {
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'
import { useLocation } from 'react-router-dom'
import type { HeaderAction, NavMode } from './types'

export type AsideSize = 'sm' | 'md' | 'lg'

const ASIDE_SIZE_WIDTHS: Record<AsideSize, number> = { sm: 320, md: 480, lg: 640 }
const ASIDE_DEFAULT_SIZE: AsideSize = 'sm'
const ASIDE_MIN_WIDTH = 240
const ASIDE_MAX_WIDTH_RATIO = 0.9

const SIDEBAR_DEFAULT_WIDTH = 300
const SIDEBAR_MIN_WIDTH = 180
const SIDEBAR_MAX_WIDTH = 480
const SIDEBAR_SNAP_THRESHOLD = 120
const SIDEBAR_STORAGE_KEY = 'layout:sidebar-width'
const NAV_PANEL_COLLAPSED_KEY = 'layout:nav-panel-collapsed'
const ASIDE_PINNED_KEY = 'layout:aside-pinned'

function asideKey(pathname: string) {
  return `layout:aside-width:${pathname}`
}

function readAsideWidth(pathname: string, defaultSize: AsideSize): number {
  try {
    const v = localStorage.getItem(asideKey(pathname))
    return clampAsideWidth(v ? Number(v) : ASIDE_SIZE_WIDTHS[defaultSize])
  } catch {
    return ASIDE_SIZE_WIDTHS[defaultSize]
  }
}

function getAsideMaxWidth(): number {
  if (typeof window === 'undefined') return 1280
  return Math.max(ASIDE_MIN_WIDTH, Math.floor(window.innerWidth * ASIDE_MAX_WIDTH_RATIO))
}

function clampAsideWidth(width: number): number {
  return Math.max(ASIDE_MIN_WIDTH, Math.min(getAsideMaxWidth(), width))
}

function readSidebarWidth(): number {
  try {
    const v = localStorage.getItem(SIDEBAR_STORAGE_KEY)
    return v ? Number(v) : SIDEBAR_DEFAULT_WIDTH
  } catch {
    return SIDEBAR_DEFAULT_WIDTH
  }
}

function readNavPanelCollapsed(): boolean {
  try {
    return localStorage.getItem(NAV_PANEL_COLLAPSED_KEY) === 'true'
  } catch {
    return false
  }
}

function readAsidePinned(): boolean {
  try {
    return localStorage.getItem(ASIDE_PINNED_KEY) === 'true'
  } catch {
    return false
  }
}

// eslint-disable-next-line react-refresh/only-export-components -- shared constants colocated with LayoutProvider
export { SIDEBAR_SNAP_THRESHOLD, SIDEBAR_MIN_WIDTH, SIDEBAR_MAX_WIDTH, ASIDE_MIN_WIDTH, getAsideMaxWidth }

interface LayoutContextValue {
  // Sidebar
  isSidebarSnapped: boolean
  snapSidebar: () => void
  expandSidebar: () => void
  sidebarWidth: number
  setSidebarWidth: (width: number) => void
  sidebarContainerRef: RefObject<HTMLDivElement | null>
  sidebarContent: ReactNode | null
  setSidebarContent: (content: ReactNode | null) => void
  sidebarPortalTarget: HTMLElement | null
  setSidebarPortalTarget: (el: HTMLElement | null) => void
  hideSidebar: boolean
  setHideSidebar: (hidden: boolean) => void

  // Nav panel (navMode="sidebar") — collapsed to an icon rail. Lives here rather than inside
  // NavPanel so app-provided slots can render their icon-only form in step with it.
  isNavPanelCollapsed: boolean
  toggleNavPanel: () => void

  // Leading nav drawer (compact width — shared by the header hamburger and NavDrawer)
  isNavDrawerOpen: boolean
  setNavDrawerOpen: (open: boolean) => void
  /** Close the drawer because the user picked an item in it — the page that pick leads to must
   *  not auto-open the drawer again (see `<Sidebar openOnCompact>`). */
  closeNavDrawerFromPick: () => void
  /** True when the current route was reached by a pick in the drawer. */
  navDrawerAutoOpenSuppressed: boolean
  /** Whether the drawer has anything to show (nav items, or a mounted `<Sidebar>` it can host).
   *  Hamburger buttons render only when this is true, alongside `navLeadingDrawer`. */
  hasNavDrawer: boolean
  /** False in `navMode="sidebar"`, where the NavPanel replaces the contextual sidebar. */
  sidebarCanUseDrawer: boolean
  // True while a PageHeader is mounted on the current page (so the shell fallback hamburger stays hidden)
  pageHeaderMounted: boolean
  setPageHeaderMounted: (v: boolean) => void

  // Aside
  isAsideOpen: boolean
  openAside: () => void
  closeAside: () => void
  toggleAside: () => void
  asideWidth: number
  setAsideWidth: (width: number) => void
  asideContent: ReactNode | null
  setAsideContent: (content: ReactNode | null) => void
  asidePinned: boolean
  toggleAsidePinned: () => void
  asideTitle: string | null
  setAsideTitle: (title: string | null) => void
  asideActions: HeaderAction[]
  setAsideActions: (actions: HeaderAction[]) => void
  asideFlush: boolean
  setAsideFlush: (flush: boolean) => void
  asideId: string | null
  setAsideId: (id: string | null) => void
  setAsideDefaultSize: (size: AsideSize) => void
}

const LayoutContext = createContext<LayoutContextValue | null>(null)

type LayoutProviderProps = {
  children: ReactNode
  /** The shell's nav mode — decides whether the compact drawer can host the contextual sidebar. */
  navMode?: NavMode
  /** Whether the compact drawer lists the app nav (non-ribbon shells with nav items). */
  hasDrawerNavItems?: boolean
}

export function LayoutProvider({ children, navMode = 'ribbon', hasDrawerNavItems = false }: LayoutProviderProps) {
  const { pathname } = useLocation()

  const [isSidebarSnapped, setSidebarSnapped] = useState(false)
  const [sidebarWidth, setSidebarWidthRaw] = useState(readSidebarWidth)
  const sidebarContainerRef = useRef<HTMLDivElement | null>(null)
  const [sidebarContent, setSidebarContent] = useState<ReactNode | null>(null)
  const [sidebarPortalTarget, setSidebarPortalTarget] = useState<HTMLElement | null>(null)
  const [hideSidebar, setHideSidebar] = useState(true)
  const [isNavPanelCollapsed, setNavPanelCollapsed] = useState(readNavPanelCollapsed)
  const [isNavDrawerOpen, setNavDrawerOpenRaw] = useState(false)
  const [navDrawerPickPending, setNavDrawerPickPending] = useState(false)
  const [autoOpenSuppressedFor, setAutoOpenSuppressedFor] = useState<string | null>(null)
  const [pageHeaderMounted, setPageHeaderMounted] = useState(false)
  const [isAsideOpen, setAsideOpen] = useState(false)
  const [asideContent, setAsideContent] = useState<ReactNode | null>(null)
  const [asideDefaultSize, setAsideDefaultSize] = useState<AsideSize>(ASIDE_DEFAULT_SIZE)
  const [asideWidth, setAsideWidthRaw] = useState(() => readAsideWidth(pathname, ASIDE_DEFAULT_SIZE))
  const [asidePinned, setAsidePinned] = useState(readAsidePinned)
  const [asideTitle, setAsideTitle] = useState<string | null>(null)
  const [asideActions, setAsideActions] = useState<HeaderAction[]>([])
  const [asideFlush, setAsideFlush] = useState(false)
  const [asideId, setAsideId] = useState<string | null>(null)

  // Reload aside width from localStorage when the route or the page's default size changes.
  // Derived-state-during-render (not an effect) so it doesn't trigger an extra commit.
  const asideWidthKey = `${pathname}:${asideDefaultSize}`
  const [lastAsideWidthKey, setLastAsideWidthKey] = useState(asideWidthKey)
  if (asideWidthKey !== lastAsideWidthKey) {
    setLastAsideWidthKey(asideWidthKey)
    setAsideWidthRaw(readAsideWidth(pathname, asideDefaultSize))
  }

  // Compact nav drawer: a navigation is the user's answer to "where to" — close the drawer so
  // the destination is visible. Same derived-state pattern as above.
  // A navigation that came from a pick in the drawer marks the new route, so a `<Sidebar>` that
  // mounts there (pages remount per route) doesn't reopen the drawer the user just left.
  const [lastDrawerPathname, setLastDrawerPathname] = useState(pathname)
  if (pathname !== lastDrawerPathname) {
    setLastDrawerPathname(pathname)
    setNavDrawerOpenRaw(false)
    setAutoOpenSuppressedFor(navDrawerPickPending ? pathname : null)
    setNavDrawerPickPending(false)
  }

  // A pick only counts until the drawer opens again: a pick that changed no route must not
  // suppress a later arrival.
  const setNavDrawerOpen = useCallback((open: boolean) => {
    if (open) setNavDrawerPickPending(false)
    setNavDrawerOpenRaw(open)
  }, [])
  const closeNavDrawerFromPick = useCallback(() => {
    setNavDrawerPickPending(true)
    setNavDrawerOpenRaw(false)
  }, [])
  const navDrawerAutoOpenSuppressed = autoOpenSuppressedFor === pathname
  const sidebarCanUseDrawer = navMode !== 'sidebar'
  const hasNavDrawer = hasDrawerNavItems || (sidebarCanUseDrawer && !hideSidebar)

  const setSidebarWidth = useCallback((width: number) => {
    const clamped = Math.max(SIDEBAR_MIN_WIDTH, Math.min(SIDEBAR_MAX_WIDTH, width))
    setSidebarWidthRaw(clamped)
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(clamped))
    } catch {}
  }, [])

  const setAsideWidth = useCallback(
    (width: number) => {
      const clamped = clampAsideWidth(width)
      setAsideWidthRaw(clamped)
      try {
        localStorage.setItem(asideKey(pathname), String(clamped))
      } catch {}
    },
    [pathname]
  )

  const toggleAsidePinned = useCallback(() => {
    setAsidePinned((v) => {
      const next = !v
      try {
        localStorage.setItem(ASIDE_PINNED_KEY, String(next))
      } catch {}
      return next
    })
  }, [])

  const toggleNavPanel = useCallback(() => {
    setNavPanelCollapsed((v) => {
      const next = !v
      try {
        localStorage.setItem(NAV_PANEL_COLLAPSED_KEY, String(next))
      } catch {}
      return next
    })
  }, [])

  const snapSidebar = useCallback(() => setSidebarSnapped(true), [])
  const expandSidebar = useCallback(() => setSidebarSnapped(false), [])
  const openAside = useCallback(() => setAsideOpen(true), [])
  const closeAside = useCallback(() => {
    setAsideOpen(false)
    setAsideId(null)
    setAsideFlush(false)
  }, [])
  const toggleAside = useCallback(() => setAsideOpen((v) => !v), [])

  const value = useMemo<LayoutContextValue>(
    () => ({
      isSidebarSnapped,
      snapSidebar,
      expandSidebar,
      sidebarWidth,
      setSidebarWidth,
      sidebarContainerRef,
      sidebarContent,
      setSidebarContent,
      sidebarPortalTarget,
      setSidebarPortalTarget,
      hideSidebar,
      setHideSidebar,
      isNavPanelCollapsed,
      toggleNavPanel,
      isNavDrawerOpen,
      setNavDrawerOpen,
      closeNavDrawerFromPick,
      navDrawerAutoOpenSuppressed,
      hasNavDrawer,
      sidebarCanUseDrawer,
      pageHeaderMounted,
      setPageHeaderMounted,
      isAsideOpen,
      openAside,
      closeAside,
      toggleAside,
      asideWidth,
      setAsideWidth,
      asideContent,
      setAsideContent,
      asidePinned,
      toggleAsidePinned,
      asideTitle,
      setAsideTitle,
      asideActions,
      setAsideActions,
      asideFlush,
      setAsideFlush,
      asideId,
      setAsideId,
      setAsideDefaultSize,
    }),
    [
      isSidebarSnapped,
      snapSidebar,
      expandSidebar,
      sidebarWidth,
      setSidebarWidth,
      sidebarContent,
      sidebarPortalTarget,
      hideSidebar,
      isNavPanelCollapsed,
      toggleNavPanel,
      isNavDrawerOpen,
      setNavDrawerOpen,
      closeNavDrawerFromPick,
      navDrawerAutoOpenSuppressed,
      hasNavDrawer,
      sidebarCanUseDrawer,
      pageHeaderMounted,
      isAsideOpen,
      openAside,
      closeAside,
      toggleAside,
      asideWidth,
      setAsideWidth,
      asideContent,
      asidePinned,
      toggleAsidePinned,
      asideTitle,
      asideActions,
      asideFlush,
      asideId,
    ]
  )

  return <LayoutContext.Provider value={value}>{children}</LayoutContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components -- hook colocated with its LayoutProvider
export function useLayout(): LayoutContextValue {
  const ctx = useContext(LayoutContext)
  if (!ctx) throw new Error('useLayout must be used within LayoutProvider')
  return ctx
}

/**
 * Inject content into the sidebar from any page component.
 */
// eslint-disable-next-line react-refresh/only-export-components -- hook colocated with its LayoutProvider
export function useSidebarContent(content: ReactNode) {
  const { setSidebarContent } = useLayout()

  useEffect(() => {
    setSidebarContent(content)
  }, [content, setSidebarContent])

  useEffect(() => {
    return () => setSidebarContent(null)
  }, [setSidebarContent])
}

/**
 * Declare the page's default aside width preset ('sm' 320 / 'md' 480 / 'lg' 640).
 * Only the initial width — a width the user has dragged to (persisted per route) always wins.
 * Reverts to 'sm' on unmount.
 */
// eslint-disable-next-line react-refresh/only-export-components -- hook colocated with its LayoutProvider
export function useAsideDefaultSize(size: AsideSize) {
  const { setAsideDefaultSize } = useLayout()

  useEffect(() => {
    setAsideDefaultSize(size)
    return () => setAsideDefaultSize(ASIDE_DEFAULT_SIZE)
  }, [setAsideDefaultSize, size])
}

/**
 * Inject content into the sliding aside from any page component.
 * The aside is open while `content` is non-null and closes when it becomes
 * null or the page unmounts — pass null to drive the common list+detail
 * pattern ("open while a row is selected") without extra state.
 * `onClose` fires only when the aside transitions from open to closed while
 * content is still present (the user dismissed it via the close button) —
 * never on mount, and never while openAside()'s state update is still
 * pending, so it can safely clear the caller's selection state.
 */
/**
 * Whether two aside contents would render the same thing: same element type, same key, and
 * shallow-equal props — the rule `React.memo` uses.
 *
 * Callers are told to pass JSX inline (`selected ? <Panel … /> : null`), so a fresh element
 * object exists on every render. Pushing that into layout state unconditionally re-renders the
 * caller, which rebuilds the element, which pushes again — an unbounded update loop. Comparing
 * by what the element *renders* rather than by identity is what makes the documented pattern
 * safe, whether or not the app compiles with React Compiler.
 */
function sameAsideContent(a: ReactNode, b: ReactNode): boolean {
  if (a === b) return true
  if (!isValidElement(a) || !isValidElement(b)) return false
  if (a.type !== b.type || a.key !== b.key) return false
  const prevProps = a.props as Record<string, unknown>
  const nextProps = b.props as Record<string, unknown>
  const prevKeys = Object.keys(prevProps)
  if (prevKeys.length !== Object.keys(nextProps).length) return false
  return prevKeys.every((key) => Object.is(prevProps[key], nextProps[key]))
}

// eslint-disable-next-line react-refresh/only-export-components -- hook colocated with its LayoutProvider
export function useAsideContent(content: ReactNode, onClose?: () => void) {
  const { setAsideContent, openAside, closeAside, isAsideOpen } = useLayout()
  const hasContent = content != null
  const wasOpenRef = useRef(false)
  const contentRef = useRef<ReactNode>(null)

  useEffect(() => {
    if (sameAsideContent(contentRef.current, content)) return
    contentRef.current = content
    setAsideContent(content)
  }, [content, setAsideContent])

  useEffect(() => {
    if (hasContent) openAside()
    else closeAside()
  }, [hasContent, openAside, closeAside])

  useEffect(() => {
    return () => {
      contentRef.current = null
      setAsideContent(null)
      closeAside()
    }
  }, [setAsideContent, closeAside])

  useEffect(() => {
    if (wasOpenRef.current && !isAsideOpen && hasContent) onClose?.()
    wasOpenRef.current = isAsideOpen
  }, [isAsideOpen, hasContent, onClose])
}
