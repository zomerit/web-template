import { cn, useLayoutClass } from '@internal/lib'
import { ArrowBackIosNew, Close, Keep } from '@internal/ui/icons'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { HeaderAction } from './types'
import { IconButton } from '../ui/IconButton'
import { ScrollArea } from '../ui/ScrollArea'
import { Tooltip } from '../ui/Tooltip'
import { headerBackClass, headerIconClass, useHeaderIconSize } from './header-icon'
import { HeaderRow } from './HeaderRow'
import { createNotificationStore, type NotificationStore } from './notifications/notification-store'
import { NotificationArea } from './notifications/NotificationArea'
import { NotificationSurfaceContext } from './notifications/NotificationSurfaceContext'
import { ASIDE_MIN_WIDTH, getAsideMaxWidth, useLayout } from './LayoutContext'
import { HEADER_HAIRLINE_STYLE, useHeaderProgress } from './use-header-progress'
import { useLayoutCapabilities } from './use-layout-capabilities'

const s = {
  root: (open: boolean, pinned: boolean) =>
    cn(
      'flex flex-col overflow-hidden shrink-0',
      'bg-surface',
      'border-l border-border',
      // Below the z-50 overlay tier so Dialogs/Selects opened from inside the aside portal above it.
      pinned ? 'relative' : 'absolute right-0 top-0 bottom-0 z-40 shadow-2xl',
      open ? 'transition-[width] duration-300 ease-in-out' : 'w-0 border-l-0'
    ),
  handle: 'absolute left-0 top-0 bottom-0 w-3 -ml-1.5 cursor-col-resize z-10 flex items-stretch group',
  handleLine:
    'w-px my-0 mx-auto bg-transparent group-hover:bg-primary/40 group-active:bg-primary/60 transition-colors duration-150',
  // The shared header row, with the hairline every region header draws once content scrolls
  // under it (the aside writes `--header-progress` from its own scroller).
  header: 'border-b shrink-0',
  content: 'flex-1 overflow-hidden',
  backdrop: 'absolute inset-0 z-30',
  // Compact width: the aside is a page of its own. Fixed over the whole viewport at the overlay
  // tier, so it covers the app header and the bottom nav bar (z-40) — a pushed page hides the tab
  // bar, as on iOS. Dialogs/Selects opened from inside portal to the end of <body>, after it, and
  // still stack above. It paints the safe-area bands itself since it runs to both screen edges.
  notifications: 'shrink-0 px-4 pt-3 empty:hidden',
  page: {
    root: cn(
      'fixed inset-0 z-50 flex flex-col bg-surface outline-none',
      'pt-[var(--safe-top)] pb-[var(--safe-bottom)]',
      'motion-safe:animate-in motion-safe:slide-in-from-right motion-safe:duration-200'
    ),
    scroll: 'min-h-0 flex-1 overflow-y-auto overscroll-contain',
  },
}

/**
 * The aside's header: the shared `HeaderRow`, so it lines up with the page's and the sidebar's,
 * and its actions follow the same `placement` rules. Its own chrome — pin and close, or the back
 * button when it is a page — sits around them.
 */
function AsideHeader({
  asideTitle,
  asideActions,
  closeAside,
  showPin,
  asidePinned,
  toggleAsidePinned,
  variant = 'panel',
}: {
  asideTitle: string | null
  asideActions: HeaderAction[]
  closeAside: () => void
  showPin: boolean
  asidePinned: boolean
  toggleAsidePinned: () => void
  /** `page`: compact full-screen presentation — a leading back button replaces the trailing close. */
  variant?: 'panel' | 'page'
}) {
  const isPage = variant === 'page'
  const iconSize = useHeaderIconSize()
  return (
    <div className={s.header} style={HEADER_HAIRLINE_STYLE} data-part="header">
      <HeaderRow
        region="aside"
        title={asideTitle ?? undefined}
        actions={asideActions}
        leading={
          isPage && (
            <IconButton
              onClick={closeAside}
              className={headerBackClass}
              aria-label="Back"
              icon={ArrowBackIosNew}
              iconSize="md"
            />
          )
        }
        trailing={
          <>
            {showPin && (
              <Tooltip content={asidePinned ? 'Unpin panel' : 'Pin panel beside content'}>
                <IconButton
                  onClick={toggleAsidePinned}
                  className={headerIconClass({ active: asidePinned })}
                  aria-label={asidePinned ? 'Unpin panel' : 'Pin panel'}
                  icon={Keep}
                  iconSize={iconSize}
                />
              </Tooltip>
            )}
            {!isPage && (
              <Tooltip content="Close panel">
                <IconButton
                  onClick={closeAside}
                  className={headerIconClass()}
                  aria-label="Close panel"
                  icon={Close}
                  iconSize={iconSize}
                />
              </Tooltip>
            )}
          </>
        }
      />
    </div>
  )
}

/**
 * The aside's own notification store. New content gets an empty one: keyed on the title and on
 * open/closed, so a closed record's notifications don't linger on the next.
 */
function useAsideNotifications(key: string): NotificationStore {
  const [current, setCurrent] = useState(() => ({ key, store: createNotificationStore() }))
  if (current.key !== key) setCurrent({ key, store: createNotificationStore() })
  return current.key === key ? current.store : createNotificationStore()
}

/**
 * Pinned between the header and the scroller; inside the scroller when `pinned` is off (a short
 * window or very large text). `flush` content has no scroller, so it stays pinned.
 */
function AsideNotifications({
  store,
  surfaceRef,
  withShell,
  flush,
  slot,
}: {
  store: NotificationStore
  surfaceRef: React.RefObject<HTMLElement | null>
  withShell: boolean
  flush: boolean
  slot: 'pinned' | 'scroller'
}) {
  const pinned = useSyncExternalStore(store.subscribe, () => store.getSnapshot().pinned)
  const here = flush || pinned ? 'pinned' : 'scroller'
  if (here !== slot) return null
  return (
    <div className={slot === 'pinned' ? s.notifications : 'pb-3 empty:hidden'} data-part="notifications">
      <NotificationArea store={store} withShell={withShell} surfaceRef={surfaceRef} label="Aside notifications" />
    </div>
  )
}

/** Compact-width presentation: the aside as a full-screen page with a back button, over the nav bar. */
function AsidePage({
  open,
  closeAside,
  asideTitle,
  asideActions,
  asideContent,
  asideFlush,
  store,
}: {
  store: NotificationStore
  open: boolean
  closeAside: () => void
  asideTitle: string | null
  asideActions: HeaderAction[]
  asideContent: React.ReactNode
  asideFlush: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null)
  useHeaderProgress(ref, viewport)

  useEffect(() => {
    if (!open) return
    // Focus the page itself (not its first control, which would pop the keyboard), so a screen
    // reader lands in it and Escape reaches the handler below.
    ref.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) closeAside()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, closeAside])

  if (!open) return null

  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={asideTitle ?? 'Detail panel'}
      className={s.page.root}
      data-component="Aside"
      data-part="page"
    >
      {/* No pin control or resize handle on touch (RFC 0030 §4). */}
      <AsideHeader
        asideTitle={asideTitle}
        asideActions={asideActions}
        closeAside={closeAside}
        showPin={false}
        asidePinned={false}
        toggleAsidePinned={closeAside}
        variant="page"
      />
      <AsideNotifications store={store} surfaceRef={ref} withShell flush={asideFlush} slot="pinned" />
      <NotificationSurfaceContext value={store}>
        {asideFlush ? (
          <div className={s.content} data-part="content">
            {asideContent}
          </div>
        ) : (
          <div ref={setViewport} className={s.page.scroll} data-part="content">
            <div className="p-4">
              <AsideNotifications store={store} surfaceRef={ref} withShell flush={asideFlush} slot="scroller" />
              {asideContent}
            </div>
          </div>
        )}
      </NotificationSurfaceContext>
    </div>
  )
}

export function Aside() {
  const {
    isAsideOpen,
    closeAside,
    asideWidth,
    setAsideWidth,
    asideContent,
    asidePinned,
    toggleAsidePinned,
    asideTitle,
    asideActions,
    asideFlush,
  } = useLayout()

  const { asideMode } = useLayoutCapabilities({ asidePinned })
  const { pointer } = useLayoutClass()
  const asideRef = useRef<HTMLElement>(null)
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null)
  useHeaderProgress(asideRef, viewport)
  const store = useAsideNotifications(`${asideTitle ?? ''}|${isAsideOpen}`)

  // Compact width → a full-screen page instead of the right-edge overlay.
  if (asideMode === 'page') {
    return (
      <AsidePage
        open={isAsideOpen}
        closeAside={closeAside}
        asideTitle={asideTitle}
        asideActions={asideActions}
        asideContent={asideContent}
        asideFlush={asideFlush}
        store={store}
      />
    )
  }

  const onHandleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault()

    const el = asideRef.current
    const startX = e.clientX
    const startWidth = asideWidth
    let lastWidth = startWidth

    // Suppress CSS transition so the aside tracks the cursor instantly
    if (el) el.style.transition = 'none'
    document.body.style.userSelect = 'none'
    document.body.style.cursor = 'col-resize'

    const onMove = (ev: MouseEvent) => {
      // Dragging left → aside grows; dragging right → shrinks
      const delta = startX - ev.clientX
      lastWidth = Math.max(ASIDE_MIN_WIDTH, Math.min(getAsideMaxWidth(), startWidth + delta))
      // Direct DOM write — no React re-render per pixel
      if (el) el.style.width = `${lastWidth}px`
    }

    const cleanup = () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
      document.body.style.userSelect = ''
      document.body.style.cursor = ''
      // Restore animated transition after drag ends
      if (el) el.style.transition = ''
    }

    const onUp = () => {
      cleanup()
      setAsideWidth(lastWidth)
    }

    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  }

  return (
    <>
      {isAsideOpen && !asidePinned && (
        <div className={s.backdrop} onClick={closeAside} aria-hidden data-component="Aside" data-part="backdrop" />
      )}
      <aside
        ref={asideRef}
        className={s.root(isAsideOpen, asidePinned)}
        style={isAsideOpen ? { width: asideWidth, maxWidth: '90vw' } : undefined}
        aria-label="Detail panel"
        aria-hidden={!isAsideOpen}
        data-component="Aside"
      >
        {isAsideOpen && (
          <>
            {/* Resize handle is meaningless on touch (RFC 0030 §4). */}
            {pointer === 'fine' && (
              <div className={s.handle} onMouseDown={onHandleMouseDown} aria-hidden data-part="resize-handle">
                <div className={s.handleLine} />
              </div>
            )}

            <AsideHeader
              asideTitle={asideTitle}
              asideActions={asideActions}
              closeAside={closeAside}
              showPin
              asidePinned={asidePinned}
              toggleAsidePinned={toggleAsidePinned}
            />

            <AsideNotifications
              store={store}
              surfaceRef={asideRef}
              withShell={false}
              flush={asideFlush}
              slot="pinned"
            />
            <NotificationSurfaceContext value={store}>
              {asideFlush ? (
                <div className={s.content} data-part="content">
                  {asideContent}
                </div>
              ) : (
                <ScrollArea className={s.content} data-part="content" viewportRef={setViewport}>
                  <div className="p-4">
                    <AsideNotifications
                      store={store}
                      surfaceRef={asideRef}
                      withShell={false}
                      flush={asideFlush}
                      slot="scroller"
                    />
                    {asideContent}
                  </div>
                </ScrollArea>
              )}
            </NotificationSurfaceContext>
          </>
        )}
      </aside>
    </>
  )
}
