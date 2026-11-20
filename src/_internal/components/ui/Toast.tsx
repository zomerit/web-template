import { cn, kitMessages, useDirection } from '@internal/lib'
import * as Radix from '@radix-ui/react-toast'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { Icon } from './Icon'
import { Close } from './icons'

export function ToastProvider(props: ComponentPropsWithoutRef<typeof Radix.Provider>) {
  // Toasts sit at the end side, so they are swiped away toward it.
  const rtl = useDirection() === 'rtl'
  return <Radix.Provider swipeDirection={rtl ? 'left' : 'right'} {...props} />
}

export function ToastViewport({ className, ...props }: ComponentPropsWithoutRef<typeof Radix.Viewport>) {
  return (
    <Radix.Viewport
      data-component="ToastViewport"
      className={cn(
        'group fixed end-4 z-toast flex flex-col gap-2 w-95 max-w-[calc(100vw-2rem)] outline-none',
        // Above the phone's bottom nav, a page's action bar and the home indicator — never over them.
        'bottom-[calc(var(--bottom-nav-height,0px)+var(--bottom-action-bar-height,0px)+1rem+env(safe-area-inset-bottom))]',
        className
      )}
      {...props}
    />
  )
}

const toastVariants = cva(
  [
    // The fill, rail and ink come from the NotificationBarView inside; the toast is its frame.
    'rounded-lg outline-none',
    // Past three, older toasts tuck behind the newest and spread again on hover or focus.
    'data-[stacked]:pointer-events-none data-[stacked]:h-0 data-[stacked]:overflow-hidden data-[stacked]:opacity-0 data-[stacked]:-mb-2 motion-safe:data-[stacked]:scale-95 motion-safe:data-[stacked]:transition-all',
    'group-hover:data-[stacked]:pointer-events-auto group-hover:data-[stacked]:mb-0 group-hover:data-[stacked]:h-auto group-hover:data-[stacked]:opacity-100 group-focus-within:data-[stacked]:pointer-events-auto group-focus-within:data-[stacked]:mb-0 group-focus-within:data-[stacked]:h-auto group-focus-within:data-[stacked]:opacity-100',
    'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:slide-out-to-right-full data-[state=open]:slide-in-from-right-full rtl:data-[state=closed]:slide-out-to-left-full rtl:data-[state=open]:slide-in-from-left-full',
  ],
  {
    variants: {
      /** @deprecated Unused since RFC 0125: the toast draws a NotificationBar, whose type sets the colour. */
      variant: {
        default: '',
        success: '',
        error: '',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
)

interface ToastProps extends ComponentPropsWithoutRef<typeof Radix.Root>, VariantProps<typeof toastVariants> {}

export function Toast({ variant, className, ...props }: ToastProps) {
  return <Radix.Root className={cn(toastVariants({ variant }), className)} {...props} />
}

export function ToastTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <Radix.Title className={cn('text-sm font-semibold text-foreground', className)}>{children}</Radix.Title>
}

export function ToastDescription({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <Radix.Description className={cn('text-sm text-muted-foreground mt-0.5', className)}>{children}</Radix.Description>
  )
}

export function ToastClose({ className, ...props }: ComponentPropsWithoutRef<typeof Radix.Close>) {
  return (
    <Radix.Close
      aria-label={kitMessages().feedback.closeNotification}
      className={cn(
        'hit-area ms-auto -me-1 -mt-1 inline-flex size-7 shrink-0 items-center justify-center rounded-md text-subtle-foreground transition-colors outline-none hover:bg-surface/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
        className
      )}
      {...props}
    >
      <Icon icon={Close} size="sm" />
    </Radix.Close>
  )
}

export function ToastAction({ className, ...props }: ComponentPropsWithoutRef<typeof Radix.Action>) {
  return (
    <Radix.Action
      className={cn(
        'inline-flex items-center justify-center shrink-0 h-7 pointer-coarse:min-h-11 px-3 text-xs font-medium rounded-md border border-input text-foreground hover:bg-muted transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className
      )}
      {...props}
    />
  )
}
