import { Children, isValidElement, type ReactNode, useRef, useState, useSyncExternalStore } from 'react'
import type { ApiError } from '../../lib/api-error'
import { useDocumentTitle } from '../../lib/use-document-title'
import { useReconnect } from '../../lib/use-reconnect'
import { ErrorState } from '../ui/ErrorState'
import { Print } from '@internal/ui/icons'
import { Aside } from './Aside'
import { Main } from './Main'
import { createNotificationStore } from './notifications/notification-store'
import { NotificationArea } from './notifications/NotificationArea'
import { NotificationSurfaceContext } from './notifications/NotificationSurfaceContext'
import { useSurfaceNotifications } from './notifications/use-notification'
import { PageHeader } from './PageHeader'
import { Sidebar } from './Sidebar'
import type { Breadcrumb, HeaderAction } from './types'
import { useHeaderProgress } from './use-header-progress'
import { useLayoutCapabilities } from './use-layout-capabilities'
import type { MaybeNotification } from '../ui/notification-item'
import { kitMessages } from '@internal/lib'

const s = {
  // `relative`: at compact width the PageHeader can float over the body (see its `root`).
  // No gap at regular width: the header's hairline is Main's top edge, so content scrolls up to
  // the line rather than vanishing a strip below it. Main's own top padding keeps it off the line.
  root: 'relative flex flex-col gap-2 md:gap-0 h-full',
  // A floating PageHeader (compact width) is out of flow, and its wrapper would still take the
  // gap — leaving the scroll area 0.5rem short of the header's top edge, so content would clip
  // under the scrim instead of passing up through it. The header adds that gap to the offset.
  header: 'shrink-0 has-[>[data-floating]]:contents',
  body: 'flex gap-5 flex-1 min-h-0',
  // Pinned notifications: between the header and the scroller, lined up with Main's padding.
  notifications: 'shrink-0 px-4 md:px-6 pt-2 empty:hidden',
}

interface PageProps {
  title: string
  breadcrumbs?: Breadcrumb[]
  actions?: HeaderAction[]
  /** Remove the default horizontal padding for edge-to-edge / full-width content. */
  flush?: boolean
  /** Skip ScrollArea and stretch to full height — for panels that manage their own layout (e.g. canvas/diagram views). */
  fill?: boolean
  /**
   * Page-scoped failure (RFC 0072 §5.3) — renders ErrorState instead of children when set. While
   * it is set, `onRetry` also runs by itself when the api comes back from an outage.
   */
  error?: ApiError | string | null
  /**
   * Notifications about the whole page, pinned between the header and the content (RFC 0125).
   * Falsy entries are skipped, so conditions read inline: `notifications={[error && {…}]}`.
   * Components deeper in the page can add more with `useNotification()`.
   */
  notifications?: MaybeNotification[]
  onRetry?: () => void
  /**
   * The page is worth printing (a quote, an invoice, a report): adds **Print** to the header's
   * actions. The print stylesheet already leaves out the navigation and the other chrome.
   */
  printable?: boolean
  children: ReactNode
}

const LAYOUT_SLOTS = [Aside, Sidebar]

function printAction(): HeaderAction {
  return {
    name: 'print',
    label: kitMessages().layout.print,
    icon: Print,
    placement: 'secondary',
    handler: () => window.print(),
  }
}

export function Page({
  title,
  breadcrumbs,
  actions,
  flush = false,
  fill = false,
  error,
  notifications,
  onRetry,
  printable = false,
  children,
}: PageProps) {
  const childArray = Children.toArray(children)
  const slots = childArray.filter((child) => isValidElement(child) && LAYOUT_SLOTS.some((T) => child.type === T))
  const mainContent = childArray.filter(
    (child) => !isValidElement(child) || !LAYOUT_SLOTS.some((T) => child.type === T)
  )
  // The tab / window title names the page too (WCAG 2.4.2), not only the PageHeader.
  useDocumentTitle(title)
  // The header's hairline fades in as Main scrolls under it — the same line under every region
  // header. Written on the root so it reaches the header without a re-render.
  const rootRef = useRef<HTMLDivElement>(null)
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null)
  useHeaderProgress(rootRef, viewport)
  const [store] = useState(createNotificationStore)
  useSurfaceNotifications(store, notifications ?? [])
  // Re-renders only when the area unpins itself (a short window, very large text), never for a
  // notification coming or going.
  const pinned = useSyncExternalStore(store.subscribe, () => store.getSnapshot().pinned)
  const { navLeadingDrawer } = useLayoutCapabilities()
  const area = <NotificationArea store={store} withShell surfaceRef={rootRef} />
  const errorMessage = typeof error === 'string' ? error : error?.message
  // The load failed during an outage and the api is back — try again without waiting for a click.
  useReconnect(() => {
    if (errorMessage) onRetry?.()
  })

  return (
    <NotificationSurfaceContext value={store}>
      <div ref={rootRef} className={s.root} data-component="Page">
        <div className={s.header} data-part="header">
          <PageHeader
            title={title}
            breadcrumbs={breadcrumbs}
            actions={printable ? [...(actions ?? []), printAction()] : actions}
            below={pinned && navLeadingDrawer ? <div className="px-4 pb-2 empty:hidden">{area}</div> : undefined}
          />
        </div>
        {pinned && !navLeadingDrawer && (
          <div className={s.notifications} data-part="notifications">
            {area}
          </div>
        )}
        <div className={s.body} data-part="body">
          <Main flush={flush} fill={fill} viewportRef={setViewport}>
            {!pinned && area}
            {errorMessage ? (
              <ErrorState
                title={kitMessages().layout.pageLoadFailed}
                message={errorMessage}
                onRetry={onRetry}
                size="4"
              />
            ) : (
              mainContent
            )}
          </Main>
          {!errorMessage && slots}
        </div>
      </div>
    </NotificationSurfaceContext>
  )
}
