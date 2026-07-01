import { create } from 'zustand'

export type ToastVariant = 'default' | 'success' | 'error'

export type ToastItem = {
  id: string
  title: string
  description?: string
  variant?: ToastVariant
  /** ms — defaults to 4000 */
  duration?: number
}

type ToastState = {
  toasts: ToastItem[]
  add: (toast: Omit<ToastItem, 'id'>) => void
  remove: (id: string) => void
}

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  add: (item) =>
    set((s) => ({
      toasts: [...s.toasts, { duration: item.variant === 'error' ? Infinity : 4000, ...item, id: crypto.randomUUID() }],
    })),
  remove: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

/** Imperative helper — call from anywhere, no hook required. */
export function toast(opts: Omit<ToastItem, 'id'>) {
  useToastStore.getState().add(opts)
}
