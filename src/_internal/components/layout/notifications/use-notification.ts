import { useContext, useId, useLayoutEffect, useRef } from 'react'
import type { MaybeNotification } from '../../ui/notification-item'
import type { NotificationStore } from './notification-store'
import { NotificationSurfaceContext } from './NotificationSurfaceContext'
import { shellNotifications } from './shell-notifications'

/**
 * Show a notification in the nearest surface's area (Page, Aside, dialog), or the shell's when
 * there is none. Falsy removes it, so a condition reads inline: `useNotification(error && {...})`.
 * Call it again for a second notification; the area orders and folds them.
 */
export function useNotification(item: MaybeNotification): void {
  const key = useId()
  const store = useContext(NotificationSurfaceContext) ?? shellNotifications
  // Every render, so the latest message node and handlers show. Only areas subscribe to the
  // store, never this component's ancestors, so this can't loop.
  useLayoutEffect(() => {
    store.set(key, item || null)
  })
  useLayoutEffect(() => () => store.set(key, null), [store, key])
}

/** The `notifications` prop of a surface: the same as `useNotification`, for a list. */
export function useSurfaceNotifications(store: NotificationStore, items: MaybeNotification[]): void {
  const prefix = useId()
  const written = useRef<string[]>([])
  useLayoutEffect(() => {
    const keys = items.map((item, i) => `prop:${prefix}:${(item && item.id) ?? i}`)
    written.current.filter((k) => !keys.includes(k)).forEach((k) => store.set(k, null))
    items.forEach((item, i) => store.set(keys[i], item || null))
    written.current = keys
  })
  useLayoutEffect(
    () => () => {
      written.current.forEach((k) => store.set(k, null))
      written.current = []
    },
    [store]
  )
}
