import type { ReactNode, ComponentPropsWithoutRef, ComponentPropsWithRef } from 'react'
import * as Radix from '@radix-ui/react-popover'
import { cn } from '@internal/lib'
import { usePopperSide } from './popper-side'
import { useSafeAreaPadding } from './safe-area-padding'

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

interface PopoverContentProps extends ComponentPropsWithRef<typeof Radix.Content> {
  children: ReactNode
}

// A modal Dialog locks scrolling with react-remove-scroll, which cancels every wheel/touchmove
// that bubbles to `document` from outside the dialog. Popover content is portaled out of it, so
// its scrollables (a long list, the time wheels) would be frozen. Keep those events local.
function stopScrollLockBubbling(node: HTMLDivElement) {
  const stop = (event: Event) => event.stopPropagation()
  node.addEventListener('wheel', stop)
  node.addEventListener('touchmove', stop)
  return () => {
    node.removeEventListener('wheel', stop)
    node.removeEventListener('touchmove', stop)
  }
}

export function PopoverContent({
  children,
  className,
  side,
  sideOffset = 6,
  collisionPadding = 8,
  ref,
  ...props
}: PopoverContentProps) {
  function setRef(node: HTMLDivElement | null) {
    if (typeof ref === 'function') ref(node)
    else if (ref) ref.current = node
    if (!node) return
    const cleanup = stopScrollLockBubbling(node)
    return () => {
      cleanup()
      if (typeof ref === 'function') ref(null)
      else if (ref) ref.current = null
    }
  }

  return (
    <Radix.Portal>
      <Radix.Content
        ref={setRef}
        side={usePopperSide(side)}
        sideOffset={sideOffset}
        collisionPadding={useSafeAreaPadding(collisionPadding)}
        className={cn(
          // Never past the screen edge, and a tall one scrolls (WCAG 1.4.10 reflow).
          'z-popover w-72 max-w-[calc(100vw-16px)] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto bg-surface border border-border rounded-lg shadow-overlay p-4 outline-none',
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
