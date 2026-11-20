import { cn, kitMessages } from '@internal/lib'
import { type RefObject, useContext, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Icon } from '../../ui/Icon'
import { KeyboardArrowDown } from '../../ui/icons'
import { NotificationBarView } from '../../ui/NotificationBar'
import { NOTIFICATION_GLYPH, NOTIFICATION_SEVERITY, type NotificationItem } from '../../ui/notification-item'
import { type NotificationStore, visible } from './notification-store'
import { NotificationSurfaceContext } from './NotificationSurfaceContext'
import { shellNotifications } from './shell-notifications'

/** A quarter of the surface, at least one notification (RFC 0125 §5). */
const BUDGET_SHARE = 0.25
/** The first notification taller than this share of the surface unpins the area. */
const UNPIN_SHARE = 1 / 3
const UNPIN_HYSTERESIS = 0.9
const GAP = 8

const s = {
  root: 'relative flex flex-col gap-2',
  list: 'flex flex-col gap-2',
  measure: 'pointer-events-none invisible absolute inset-x-0 top-0 flex flex-col gap-2',
  fold: 'flex w-full items-center gap-2 rounded-lg border border-border bg-surface-raised px-3 py-1.5 text-start text-sm text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11',
  live: 'sr-only',
}

interface NotificationAreaProps {
  /** Omitted: the nearest surface's store (a page with no <Page> places it this way). */
  store?: NotificationStore
  /** Also show the shell's notifications (Page; Aside at compact width). */
  withShell?: boolean
  /** The element whose height the budget is a share of. Defaults to the area's parent. */
  surfaceRef?: RefObject<HTMLElement | null>
  /** Region label. "Notifications" by default. */
  label?: string
}

type Layout = { fit: number; surface: number }

function plainText(el: Element | null): string {
  const message = el?.querySelector('[data-part="message"]')
  return message
    ? Array.from(message.children, (c) => c.textContent?.trim())
        .filter(Boolean)
        .join(' — ')
    : ''
}

/** How many of the notifications (their `heights`, in order) fit the surface's budget, the fold row included. */
function fitCount(heights: number[], total: number, foldHeight: number, surface: number): number {
  // Unknown surface height (not laid out yet): show everything rather than fold on a guess.
  if (surface <= 0) return total
  const budget = surface * BUDGET_SHARE
  let fit = 1
  let used = 0
  for (let n = 1; n <= heights.length; n++) {
    used += heights[n - 1] + (n > 1 ? GAP : 0)
    if (used + (n < total ? GAP + foldHeight : 0) <= budget) fit = n
  }
  // Several notifications that would all fit shouldn't fold just because the fold row doesn't.
  return used <= budget && heights.length === total ? total : fit
}

/**
 * The pinned place for a surface's notifications, drawn between its header and its scroller. It
 * orders (error first), dedupes by id, fits them to a quarter of the surface and folds the rest
 * behind one row, so a stack of notifications can't push the content off screen.
 */
export function NotificationArea({
  store: storeProp,
  withShell,
  surfaceRef,
  label = 'Notifications',
}: NotificationAreaProps) {
  const surfaceStore = useContext(NotificationSurfaceContext)
  const store = storeProp ?? surfaceStore ?? shellNotifications
  const snap = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const shellSnap = useSyncExternalStore(shellNotifications.subscribe, shellNotifications.getSnapshot)
  const entries = visible(snap, ...(withShell && store !== shellNotifications ? [shellSnap] : []))
  const total = entries.length

  const rootRef = useRef<HTMLElement>(null)
  const measureRef = useRef<HTMLDivElement>(null)
  const foldMeasureRef = useRef<HTMLDivElement>(null)
  const [layout, setLayout] = useState<Layout>({ fit: total, surface: 0 })
  const assertiveRef = useRef<HTMLDivElement>(null)
  const politeRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root || total === 0) return
    const surfaceEl = surfaceRef?.current ?? root.parentElement
    const measure = () => {
      const surface = surfaceEl?.clientHeight ?? 0
      const copy = measureRef.current
      const heights = copy
        ? Array.from(copy.children, (c) => (c as HTMLElement).offsetHeight)
        : Array.from(root.querySelectorAll<HTMLElement>('[data-part="item"]'), (c) => c.offsetHeight)
      const foldHeight = foldMeasureRef.current?.offsetHeight ?? 0
      const fit = fitCount(heights, total, foldHeight, surface)
      if (surface > 0) {
        const first = heights[0] ?? 0
        const limit = surface * UNPIN_SHARE
        const pinned = store.getSnapshot().pinned
        if (pinned && first > limit) store.setPinned(false)
        else if (!pinned && first < limit * UNPIN_HYSTERESIS) store.setPinned(true)
      }
      setLayout((prev) => (prev.fit === fit && prev.surface === surface ? prev : { fit, surface }))
    }
    measure()
    const ro = new ResizeObserver(measure)
    if (surfaceEl) ro.observe(surfaceEl)
    if (measureRef.current) ro.observe(measureRef.current)
    ro.observe(root)
    return () => ro.disconnect()
  })

  useLayoutEffect(() => {
    if (total === 0 && !store.getSnapshot().pinned) store.setPinned(true)
  })

  const fit = Math.min(layout.fit, total)
  const expanded = snap.expanded && total > fit
  const shown = expanded ? entries : entries.slice(0, fit)
  const hidden = entries.slice(shown.length)

  useLayoutEffect(() => {
    if (snap.expanded && total <= fit) store.setExpanded(false)
  })

  // Announce each notification once, folded or not. The set lives on the store, so a remount or a
  // move between pinned and unpinned stays quiet.
  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    const next = { assertive: [] as string[], polite: [] as string[] }
    for (const e of entries) {
      const id = e.item.id ?? e.key
      if (store.announced.has(id)) continue
      store.announced.add(id)
      const text = plainText(
        Array.from(root.querySelectorAll<HTMLElement>('[data-key]')).find((el) => el.dataset.key === e.key) ?? null
      )
      if (text) next[NOTIFICATION_SEVERITY[e.item.type] <= 1 ? 'assertive' : 'polite'].push(text)
    }
    // Written straight to the live regions: they are announcements, not state to render from.
    if (next.assertive.length && assertiveRef.current) assertiveRef.current.textContent = next.assertive.join('. ')
    if (next.polite.length && politeRef.current) politeRef.current.textContent = next.polite.join('. ')
  })

  if (total === 0) return null

  const closeOf = (item: NotificationItem) =>
    item.onClose || item.closable
      ? () => {
          item.onClose?.()
          if (item.closable) store.close(item.id)
        }
      : undefined

  const surfaceMax = layout.surface > 0 ? layout.surface * 0.5 : undefined

  return (
    <section ref={rootRef} aria-label={label} data-component="NotificationArea" className={s.root}>
      <div
        className={cn(s.list, expanded && 'overflow-y-auto')}
        style={expanded && surfaceMax ? { maxHeight: surfaceMax } : undefined}
        data-part="list"
      >
        {shown.map((e) => (
          <div key={e.item.id ?? e.key} data-part="item" data-key={e.key}>
            <NotificationBarView item={e.item} onClose={closeOf(e.item)} />
          </div>
        ))}
      </div>
      {expanded && (
        <button
          type="button"
          data-part="fold"
          aria-expanded={true}
          className={s.fold}
          onClick={() => store.setExpanded(false)}
        >
          <span className="flex-1">{kitMessages().layout.showLess}</span>
          <Icon icon={KeyboardArrowDown} size="sm" className="rotate-180" />
        </button>
      )}
      {hidden.length > 0 && (
        <button
          type="button"
          data-part="fold"
          aria-expanded={false}
          aria-label={kitMessages().layout.showMoreNotifications(hidden.length)}
          className={s.fold}
          onClick={() => store.setExpanded(true)}
        >
          <span className="flex-1">{kitMessages().layout.moreNotifications(hidden.length)}</span>
          {hidden.map((e) => (
            <Icon key={e.item.id ?? e.key} icon={NOTIFICATION_GLYPH[e.item.type]} size="sm" />
          ))}
          <Icon icon={KeyboardArrowDown} size="sm" />
        </button>
      )}
      {total > 1 && (
        <div ref={measureRef} aria-hidden inert className={s.measure} data-part="measure">
          {entries.map((e) => (
            <div key={e.item.id ?? e.key} data-part="measured" data-key={e.key}>
              <NotificationBarView item={e.item} />
            </div>
          ))}
        </div>
      )}
      <div
        ref={foldMeasureRef}
        aria-hidden
        inert
        className={cn(s.fold, 'pointer-events-none invisible absolute inset-x-0 top-0')}
      >
        <span className="flex-1">{kitMessages().layout.moreNotifications(0)}</span>
        <Icon icon={KeyboardArrowDown} size="sm" />
      </div>
      <div className={s.live} data-part="live">
        <div ref={assertiveRef} aria-live="assertive" aria-atomic="true" />
        <div ref={politeRef} aria-live="polite" aria-atomic="true" />
      </div>
    </section>
  )
}
