import { cn } from '@internal/lib'
import type { ReactNode } from 'react'
import { ScrollArea } from '../ui'

const s = {
  root: 'flex-1 min-w-0 overflow-hidden',
  content: 'flex flex-col gap-4',
  // Bottom padding tracks the compact nav bar + safe area (RFC 0030 §5); at
  // regular width --content-bottom-inset is 0, leaving the normal 1.5rem (pb-6).
  padded: 'px-4 md:px-6 [padding-bottom:calc(1.5rem+var(--content-bottom-inset)+4.75rem)] md:pb-6',
}

interface MainProps {
  children: ReactNode
  /** Remove the default horizontal padding for edge-to-edge / full-width content (e.g. chat, full-bleed panels). */
  flush?: boolean
  /** Skip ScrollArea and stretch to full height — for panels that manage their own layout (e.g. canvas/diagram views) */
  fill?: boolean
}

export function Main({ children, flush = false, fill = false }: MainProps) {
  if (fill) {
    return (
      <div className={cn(s.root, 'flex flex-col')} data-component="Main" data-part="fill">
        {children}
      </div>
    )
  }
  return (
    // `fit` is required: Radix's viewport wraps children in a `display: table` div that sizes
    // to content, so without it a wide child (e.g. a many-column table) stretches the whole
    // page past the viewport instead of scrolling inside its own container.
    <ScrollArea className={s.root} fit>
      <main className={cn(s.content, !flush && s.padded)} data-component="Main">
        {children}
      </main>
    </ScrollArea>
  )
}
