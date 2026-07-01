import { cn } from '../../lib'
import { useToastStore } from '../../lib/use-toast'
import { Icon } from './Icon'
import { Toast, ToastClose, ToastDescription, ToastTitle } from './Toast'
import { Error } from './icons'

/**
 * Drop-in companion to <ToastViewport />.
 * Render once near the viewport — it reads from the toast store and
 * renders active toasts automatically.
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
      {toasts.map((t) => (
        <Toast
          key={t.id}
          variant={t.variant}
          duration={t.duration}
          onOpenChange={(open) => {
            if (!open) remove(t.id)
          }}
          defaultOpen
        >
          {t.variant === 'error' && (
            <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-destructive text-destructive-foreground">
              <Icon icon={Error} size="lg" />
            </span>
          )}
          <div className="flex-1 min-w-0">
            <ToastTitle className={cn(t.variant === 'error' && 'text-destructive-subtle-foreground')}>
              {t.title}
            </ToastTitle>
            {t.description && (
              <ToastDescription className={cn(t.variant === 'error' && 'text-destructive-subtle-foreground/90')}>
                {t.description}
              </ToastDescription>
            )}
          </div>
          <ToastClose
            className={cn(
              t.variant === 'error' && 'text-destructive-subtle-foreground hover:text-destructive-subtle-foreground'
            )}
          />
        </Toast>
      ))}
    </>
  )
}
