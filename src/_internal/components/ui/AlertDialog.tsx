import type { ReactNode, ComponentPropsWithoutRef } from 'react'
import * as Radix from '@radix-ui/react-alert-dialog'
import { cn, haptic } from '@internal/lib'

export function AlertDialog(props: ComponentPropsWithoutRef<typeof Radix.Root>) {
  return <Radix.Root {...props} />
}

export function AlertDialogTrigger(props: ComponentPropsWithoutRef<typeof Radix.Trigger>) {
  return <Radix.Trigger {...props} />
}

interface AlertDialogContentProps extends ComponentPropsWithoutRef<typeof Radix.Content> {
  children: ReactNode
}

export function AlertDialogContent({ children, className, onOpenAutoFocus, ...props }: AlertDialogContentProps) {
  return (
    <Radix.Portal>
      <Radix.Overlay className="fixed inset-0 z-overlay bg-overlay data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
      <Radix.Content
        className={cn(
          'fixed left-1/2 top-1/2 z-modal -translate-x-1/2 -translate-y-1/2',
          'w-full max-w-md bg-surface border border-border rounded-xl shadow-modal p-6 outline-none',
          'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95',
          className
        )}
        onOpenAutoFocus={(event) => {
          // An alert dialog is a confirm with consequences — in the iOS app the phone says so too.
          haptic('warning')
          onOpenAutoFocus?.(event)
        }}
        {...props}
      >
        {children}
      </Radix.Content>
    </Radix.Portal>
  )
}

export function AlertDialogHeader({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('flex flex-col gap-1 mb-4', className)}>{children}</div>
}

export function AlertDialogTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <Radix.Title className={cn('text-base font-semibold text-foreground', className)}>{children}</Radix.Title>
}

export function AlertDialogDescription({ children, className }: { children: ReactNode; className?: string }) {
  return <Radix.Description className={cn('text-sm text-muted-foreground', className)}>{children}</Radix.Description>
}

export function AlertDialogFooter({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('flex justify-end gap-2 mt-6', className)}>{children}</div>
}

export function AlertDialogAction({ className, ...props }: ComponentPropsWithoutRef<typeof Radix.Action>) {
  return (
    <Radix.Action
      className={cn(
        'inline-flex items-center justify-center h-9 pointer-coarse:min-h-11 px-4 text-sm font-medium rounded-lg bg-destructive text-destructive-foreground hover:bg-destructive-hover transition-colors duration-fast outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className
      )}
      // Confirms something irreversible: a tour never clicks it (RFC 0126 §7.3).
      data-tour-no-click=""
      {...props}
    />
  )
}

export function AlertDialogCancel({ className, ...props }: ComponentPropsWithoutRef<typeof Radix.Cancel>) {
  return (
    <Radix.Cancel
      className={cn(
        'inline-flex items-center justify-center h-9 pointer-coarse:min-h-11 px-4 text-sm font-medium rounded-lg border border-input text-foreground hover:bg-muted transition-colors duration-fast outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className
      )}
      {...props}
    />
  )
}
