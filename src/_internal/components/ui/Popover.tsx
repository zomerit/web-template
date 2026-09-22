import type { ReactNode, ComponentPropsWithoutRef } from 'react'
import * as Radix from '@radix-ui/react-popover'
import { cn } from '@internal/lib'

export function Popover(props: ComponentPropsWithoutRef<typeof Radix.Root>) {
  return <Radix.Root {...props} />
}

export function PopoverTrigger(props: ComponentPropsWithoutRef<typeof Radix.Trigger>) {
  return <Radix.Trigger {...props} />
}

export function PopoverAnchor(props: ComponentPropsWithoutRef<typeof Radix.Anchor>) {
  return <Radix.Anchor {...props} />
}

export function PopoverClose(props: ComponentPropsWithoutRef<typeof Radix.Close>) {
  return <Radix.Close {...props} />
}

interface PopoverContentProps extends ComponentPropsWithoutRef<typeof Radix.Content> {
  children: ReactNode
}

export function PopoverContent({
  children,
  className,
  sideOffset = 6,
  collisionPadding = 8,
  ...props
}: PopoverContentProps) {
  return (
    <Radix.Portal>
      <Radix.Content
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        className={cn(
          // Never past the screen edge, and a tall one scrolls (WCAG 1.4.10 reflow).
          'z-50 w-72 max-w-[calc(100vw-16px)] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto bg-surface border border-border rounded-lg shadow-lg p-4 outline-none',
          'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95',
          className
        )}
        {...props}
      >
        {children}
      </Radix.Content>
    </Radix.Portal>
  )
}
