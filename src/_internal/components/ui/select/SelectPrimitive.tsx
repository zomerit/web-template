import type { ReactNode, ComponentPropsWithoutRef } from 'react'
import * as Radix from '@radix-ui/react-select'
import { cn } from '@internal/lib'
import { useSafeAreaPadding } from '../safe-area-padding'
import { EDGE_GAP } from './style'

export function Select(props: ComponentPropsWithoutRef<typeof Radix.Root>) {
  return <Radix.Root {...props} />
}

export function SelectTrigger({ className, ...props }: ComponentPropsWithoutRef<typeof Radix.Trigger>) {
  return (
    <Radix.Trigger
      className={cn(
        'inline-flex items-center justify-between gap-2 h-9 pointer-coarse:min-h-11 w-full px-3 text-sm rounded-lg border border-input bg-surface text-foreground outline-none transition-colors duration-fast cursor-pointer',
        'hover:border-border-strong focus:border-primary focus-visible:ring-2 focus-visible:ring-ring data-[placeholder]:text-subtle-foreground',
        className
      )}
      {...props}
    >
      <Radix.Value />
      <Radix.Icon aria-hidden className="text-subtle-foreground text-[10px] shrink-0">
        ▾
      </Radix.Icon>
    </Radix.Trigger>
  )
}

interface SelectContentProps extends ComponentPropsWithoutRef<typeof Radix.Content> {
  children: ReactNode
}

export function SelectContent({ children, className, collisionPadding = EDGE_GAP, ...props }: SelectContentProps) {
  return (
    <Radix.Portal>
      <Radix.Content
        position="popper"
        sideOffset={4}
        collisionPadding={useSafeAreaPadding(collisionPadding)}
        className={cn(
          'z-popover min-w-[var(--radix-select-trigger-width)] max-h-[min(var(--radix-select-content-available-height),20rem)] bg-surface-raised border border-border rounded-lg shadow-overlay p-1 outline-none',
          'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
          className
        )}
        {...props}
      >
        <Radix.Viewport>{children}</Radix.Viewport>
      </Radix.Content>
    </Radix.Portal>
  )
}

export function SelectItem({ className, children, ...props }: ComponentPropsWithoutRef<typeof Radix.Item>) {
  return (
    <Radix.Item
      className={cn(
        'flex min-h-8 pointer-coarse:min-h-11 items-center px-3 py-1.5 text-sm text-foreground rounded-md cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring transition-colors duration-fast',
        'data-[highlighted]:bg-muted data-[state=checked]:text-primary',
        className
      )}
      {...props}
    >
      <Radix.ItemText>{children}</Radix.ItemText>
    </Radix.Item>
  )
}

export function SelectGroup(props: ComponentPropsWithoutRef<typeof Radix.Group>) {
  return <Radix.Group {...props} />
}

export function SelectLabel({ className, ...props }: ComponentPropsWithoutRef<typeof Radix.Label>) {
  return (
    <Radix.Label
      className={cn('px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-subtle-foreground', className)}
      {...props}
    />
  )
}

export function SelectSeparator({ className, ...props }: ComponentPropsWithoutRef<typeof Radix.Separator>) {
  return <Radix.Separator className={cn('my-1 h-px bg-border', className)} {...props} />
}
