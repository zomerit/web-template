import { create } from 'zustand'
import { haptic } from './native-shell'
import type { NotificationItem, NotificationType } from '../components/ui/notification-item'

/** @deprecated Use `type` (RFC 0125). `default` is `info`. */
export type ToastVariant = 'default' | 'success' | 'error'

/** @deprecated Use `NotificationItem` fields: `variant` → `type`, `description` → `message`. */
export type LegacyToast = {
  title: string
  description?: string
  variant?: ToastVariant
  duration?: number
}

export type ToastOptions = NotificationItem & {
  /** ms. Default: 4000 (info, success), 8000 (warning), none for an error; at least 8000 with actions. */
  duration?: number
}

export type ToastItem = ToastOptions & {
  id: string
  /** Bumped when the same `id` is shown again, so the timer restarts. */
  generation: number
}

type ToastState = {
  toasts: ToastItem[]
  add: (toast: ToastOptions | LegacyToast) => string
  remove: (id: string) => void
}

const LEGACY_TYPE: Record<ToastVariant, NotificationType> = { default: 'info', success: 'success', error: 'error' }
const DEFAULT_DURATION: Record<NotificationType, number> = { info: 4000, success: 4000, warning: 8000, error: Infinity }
const WITH_ACTIONS_MIN = 8000

function normalize(opts: ToastOptions | LegacyToast): ToastOptions {
  if ('type' in opts) return opts
  return {
    type: LEGACY_TYPE[opts.variant ?? 'default'],
    title: opts.title,
    message: opts.description,
    duration: opts.duration,
  }
}

export function toastDuration(item: ToastOptions): number {
  if (item.duration !== undefined) return item.duration
  const base = DEFAULT_DURATION[item.type]
  return item.actions?.length ? Math.max(base, WITH_ACTIONS_MIN) : base
}

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  add: (opts) => {
    const item = normalize(opts)
    const id = item.id ?? crypto.randomUUID()
    set((s) => {
      const existing = s.toasts.find((t) => t.id === id)
      const next = {
        ...item,
        id,
        duration: toastDuration(item),
        generation: (existing?.generation ?? -1) + 1,
      } as ToastItem
      return { toasts: existing ? s.toasts.map((t) => (t.id === id ? next : t)) : [...s.toasts, next] }
    })
    return id
  },
  remove: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

/** Imperative helper — call from anywhere, no hook required. Returns the toast's id. */
export function toast(opts: ToastOptions | LegacyToast): string {
  const id = useToastStore.getState().add(opts)
  // RFC 0135 §6.2 — a success, warning or error the person caused gets its tap in the iOS app.
  const type = 'type' in opts ? opts.type : LEGACY_TYPE[opts.variant ?? 'default']
  if (type === 'success' || type === 'warning' || type === 'error') haptic(type)
  return id
}

export function dismissToast(id: string) {
  useToastStore.getState().remove(id)
}
