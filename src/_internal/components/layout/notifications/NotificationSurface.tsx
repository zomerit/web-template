import { useState, type ReactNode } from 'react'
import { createNotificationStore } from './notification-store'
import { NotificationSurfaceContext } from './NotificationSurfaceContext'

/**
 * A surface of its own: `useNotification()` inside posts here, and a `NotificationArea` inside
 * shows it. For a demo or a custom panel; `Page`, `Aside` and `DialogContent` already are one.
 */
export function NotificationSurface({ children }: { children: ReactNode }) {
  const [store] = useState(createNotificationStore)
  return <NotificationSurfaceContext value={store}>{children}</NotificationSurfaceContext>
}
