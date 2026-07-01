import { cn } from '@internal/lib'
import * as Radix from '@radix-ui/react-scroll-area'
import type { ReactNode } from 'react'

interface ScrollAreaProps {
  children: ReactNode
  className?: string
  viewportClassName?: string
  thumbClassName?: string

  /**
   * fit to parent width. If true, all direct children of the viewport will be forced to be block elements and take full width. This is useful when you want to create a scrollable column of items without having to set the width of each item.
   */
  fit?: boolean

  /** Keep scrolling but hide the visible scrollbar track/thumb. */
  hideScrollbar?: boolean

  /** When to reveal the scrollbar. Radix default is `hover`; `always` keeps the thin track permanently visible. */
  scrollbar?: 'auto' | 'always' | 'scroll' | 'hover'
}

export function ScrollArea({
  children,
  className,
  viewportClassName,
  thumbClassName,
  fit,
  hideScrollbar,
  scrollbar = 'hover',
}: ScrollAreaProps) {
  return (
    <Radix.Root type={scrollbar} className={cn(fit && 'flex-1 min-h-0', className)}>
      <Radix.Viewport
        data-part="viewport"
        className={cn('h-full w-full', fit && '*:block! *:w-full!', viewportClassName)}
      >
        {children}
      </Radix.Viewport>
      {!hideScrollbar && (
        <Radix.Scrollbar orientation="vertical" className="flex w-1.5 touch-none p-px">
          <Radix.Thumb className={cn('relative flex-1 rounded-full bg-border-strong', thumbClassName)} />
        </Radix.Scrollbar>
      )}
    </Radix.Root>
  )
}
