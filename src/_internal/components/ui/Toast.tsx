import { cn } from '@internal/lib'
import * as Radix from '@radix-ui/react-toast'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { Icon } from './Icon'
import { Close } from './icons'

export function ToastProvider(props: ComponentPropsWithoutRef<typeof Radix.Provider>) {
  return <Radix.Provider {...props} />
}

export function ToastViewport({ className, ...props }: ComponentPropsWithoutRef<typeof Radix.Viewport>) {
  return (
    <Radix.Viewport
      className={cn(
        'fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-95 max-w-[calc(100vw-2rem)] outline-none',
        className
      )}
      {...props}
    />
  )
}

const toastVariants = cva(
  [
    'flex items-start gap-3 rounded-lg p-4 shadow-lg outline-none',
    'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:slide-out-to-right-full data-[state=open]:slide-in-from-right-full',
  ],
  {
    variants: {
      variant: {
        default: 'bg-surface-raised border border-border',
        success: 'bg-success-subtle border border-success-border',
        error: 'bg-destructive-subtle border border-destructive-border border-l-4 shadow-destructive/10',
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
      aria-label="Close notification"
      className={cn(
        'hit-area ml-auto -mr-1 -mt-1 inline-flex size-7 shrink-0 items-center justify-center rounded-md text-subtle-foreground transition-colors outline-none hover:bg-surface/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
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
