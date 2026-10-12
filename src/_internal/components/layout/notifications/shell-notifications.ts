import { createNotificationStore } from './notification-store'

/** Notifications raised outside any surface (the shell: trial expiry, offline). */
export const shellNotifications = createNotificationStore()
