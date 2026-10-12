import { useToastStore } from '../../lib/use-toast'
import { NotificationBarView } from './NotificationBar'
import { Toast } from './Toast'

/** Past this many, the older toasts tuck behind the newest. */
const VISIBLE = 3

/**
 * Drop-in companion to <ToastViewport />.
 * Render once near the viewport — it reads from the toast store and
 * renders active toasts automatically. Each is a notification bar (RFC 0125), so a toast and a
 * pinned notification are the same shape.
 *
 * Usage in App.tsx:
 *   <ToastProvider>
 *     ...
 *     <Toaster />
 *     <ToastViewport />
 *   </ToastProvider>
 */
export function Toaster() {
  const toasts = useToastStore((s) => s.toasts)
  const remove = useToastStore((s) => s.remove)

  return (
    <>
      {toasts.map((t, i) => (
        <Toast
          // The generation restarts Radix's timer when the same id is shown again.
          key={`${t.id}:${t.generation}`}
          type={t.type === 'error' || t.type === 'warning' ? 'foreground' : 'background'}
          duration={t.duration}
          onOpenChange={(open) => {
            if (!open) remove(t.id)
          }}
          data-stacked={i < toasts.length - VISIBLE ? '' : undefined}
          defaultOpen
        >
          <NotificationBarView
            item={{
              ...t,
              // An action is a shortcut: once it has run, the toast has done its job.
              actions: t.actions?.map((a) => ({
                ...a,
                handler: () => {
                  a.handler()
                  remove(t.id)
                },
              })),
            }}
            onClose={() => {
              t.onClose?.()
              remove(t.id)
            }}
          />
        </Toast>
      ))}
    </>
  )
}
