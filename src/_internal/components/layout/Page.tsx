import { Children, isValidElement, type ReactNode, useRef, useState } from 'react'
import type { ApiError } from '../../lib/api-error'
import { useDocumentTitle } from '../../lib/use-document-title'
import { useReconnect } from '../../lib/use-reconnect'
import { ErrorState } from '../ui/ErrorState'
import { Aside } from './Aside'
import { Main } from './Main'
import { PageHeader } from './PageHeader'
import { Sidebar } from './Sidebar'
import type { Breadcrumb, HeaderAction } from './types'
import { useHeaderProgress } from './use-header-progress'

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
  onRetry?: () => void
  children: ReactNode
}

const LAYOUT_SLOTS = [Aside, Sidebar]

export function Page({
  title,
  breadcrumbs,
  actions,
  flush = false,
  fill = false,
  error,
  onRetry,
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
  const errorMessage = typeof error === 'string' ? error : error?.message
  // The load failed during an outage and the api is back — try again without waiting for a click.
  useReconnect(() => {
    if (errorMessage) onRetry?.()
  })

  return (
    <div ref={rootRef} className={s.root} data-component="Page">
      <div className={s.header} data-part="header">
        <PageHeader title={title} breadcrumbs={breadcrumbs} actions={actions} />
      </div>
      <div className={s.body} data-part="body">
        <Main flush={flush} fill={fill} viewportRef={setViewport}>
          {errorMessage ? (
            <ErrorState title="Couldn't load this page" message={errorMessage} onRetry={onRetry} size="4" />
          ) : (
            mainContent
          )}
        </Main>
        {!errorMessage && slots}
      </div>
    </div>
  )
}
