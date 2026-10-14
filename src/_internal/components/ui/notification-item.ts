import type { ReactNode } from 'react'
import { CancelW700, CheckCircleW700, InfoW700, WarningW700, type AppIcon } from './icons'

export type NotificationType = 'info' | 'success' | 'warning' | 'error'

export type NotificationAction = {
  label: string
  handler: () => void
  icon?: AppIcon
  disabled?: boolean
  /** A spinner in place of the icon, and disabled, while the action runs. */
  busy?: boolean
}

type NotificationText = { title: string; message?: ReactNode } | { title?: string; message: ReactNode }

export type NotificationItem = NotificationText & {
  id?: string
  type: NotificationType
  actions?: NotificationAction[]
  /** Replaces the type's glyph in the bar's rail — e.g. a `Spinner` for work in progress. */
  icon?: ReactNode
  onClose?: () => void
} & ({ closable?: false } | { closable: true; id: string })

/** Error first. Used by the area and by the fold row's glyphs. */
export const NOTIFICATION_SEVERITY: Record<NotificationType, number> = { error: 0, warning: 1, info: 2, success: 3 }

/** What `useNotification` and the `notifications` prop accept, so conditions read inline. */
export type MaybeNotification = NotificationItem | null | false | undefined

/** The glyph for each type, shared by the bar, the fold row and `Callout`. */
export const NOTIFICATION_GLYPH: Record<NotificationType, AppIcon> = {
  info: InfoW700,
  success: CheckCircleW700,
  warning: WarningW700,
  error: CancelW700,
}
