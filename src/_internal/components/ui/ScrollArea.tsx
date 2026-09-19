import { cn } from '@internal/lib'
import * as Radix from '@radix-ui/react-scroll-area'
import type { ReactNode, Ref } from 'react'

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

  /**
   * The scrolling element itself — the node that owns `scrollTop`, not the
   * `Root`. For callers that follow streaming content and need to know whether
   * the reader has scrolled away from it.
   */
  viewportRef?: Ref<HTMLDivElement>

  /** Region-naming tags forwarded to the scroll root — see "Naming layout regions" in web.md. */
  'data-component'?: string
  'data-part'?: string
}

export function ScrollArea({
  children,
  className,
  viewportClassName,
  thumbClassName,
  fit,
  hideScrollbar,
  scrollbar = 'hover',
  viewportRef,
  'data-component': dataComponent,
  'data-part': dataPart,
}: ScrollAreaProps) {
  return (
    <Radix.Root
      type={scrollbar}
      className={cn(fit && 'flex-1 min-h-0', className)}
      data-component={dataComponent}
      data-part={dataPart}
    >
      <Radix.Viewport
        ref={viewportRef}
        data-part="viewport"
        // `overscroll-contain`: this is where the app's elasticity lives. Without it a bounce at
        // either end chains to the document and drags the shell's chrome (headers, nav bar) with
        // it — most visibly in an installed iOS app, where no browser UI absorbs the slack.
        className={cn('h-full w-full overscroll-contain', fit && '*:block! *:w-full!', viewportClassName)}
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
