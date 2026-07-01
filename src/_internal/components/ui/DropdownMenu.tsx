import type { ReactNode, ComponentPropsWithoutRef } from 'react'
import * as Radix from '@radix-ui/react-dropdown-menu'
import { cn } from '@internal/lib'

export function DropdownMenu({ children }: { children: ReactNode }) {
  return <Radix.Root>{children}</Radix.Root>
}

export function DropdownMenuTrigger(props: ComponentPropsWithoutRef<typeof Radix.Trigger>) {
  return <Radix.Trigger {...props} />
}

interface DropdownMenuContentProps extends ComponentPropsWithoutRef<typeof Radix.Content> {
  children: ReactNode
}

export function DropdownMenuContent({ children, className, ...props }: DropdownMenuContentProps) {
  return (
    <Radix.Portal>
      <Radix.Content
        className={cn(
          'z-50 min-w-[160px] bg-surface-raised border border-border rounded-lg shadow-lg p-1 outline-none',
          className
        )}
        {...props}
      >
        {children}
      </Radix.Content>
    </Radix.Portal>
  )
}

export function DropdownMenuLabel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <Radix.Label
      className={cn('px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-subtle-foreground', className)}
    >
      {children}
    </Radix.Label>
  )
}

export function DropdownMenuSeparator({ className }: { className?: string }) {
  return <Radix.Separator className={cn('my-1 h-px bg-border', className)} />
}

interface DropdownMenuItemProps extends ComponentPropsWithoutRef<typeof Radix.Item> {
  destructive?: boolean
}

export function DropdownMenuItem({ destructive, className, ...props }: DropdownMenuItemProps) {
  return (
    <Radix.Item
      className={cn(
        'flex items-center gap-2 px-3 py-1.5 text-sm rounded-md cursor-pointer select-none outline-none transition-colors duration-100',
        destructive
          ? 'text-destructive data-[highlighted]:bg-destructive-subtle'
          : 'text-foreground data-[highlighted]:bg-muted',
        className
      )}
      {...props}
    />
  )
}

export function DropdownMenuRadioGroup(props: ComponentPropsWithoutRef<typeof Radix.RadioGroup>) {
  return <Radix.RadioGroup {...props} />
}

interface DropdownMenuRadioItemProps extends ComponentPropsWithoutRef<typeof Radix.RadioItem> {
  indicator?: ReactNode
}

export function DropdownMenuRadioItem({ children, indicator, className, ...props }: DropdownMenuRadioItemProps) {
  return (
    <Radix.RadioItem
      className={cn(
        'flex items-center justify-between px-3 py-1.5 text-sm text-foreground rounded-md cursor-pointer select-none outline-none data-[highlighted]:bg-muted transition-colors duration-100',
        className
      )}
      {...props}
    >
      {children}
      <Radix.ItemIndicator>
        <span className="text-primary text-xs">{indicator ?? '✓'}</span>
      </Radix.ItemIndicator>
    </Radix.RadioItem>
  )
}
