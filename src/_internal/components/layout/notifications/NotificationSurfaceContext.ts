import { createContext } from 'react'
import type { NotificationStore } from './notification-store'

/** The nearest surface's store, or `null` in the shell. */
export const NotificationSurfaceContext = createContext<NotificationStore | null>(null)
