import { cn } from '@internal/lib'
import type { ReactNode, Ref } from 'react'
import { ScrollArea } from '../ui'
import { MAIN_ID } from './main-id'

const s = {
  root: 'flex-1 min-w-0 overflow-hidden',
  // A floating PageHeader (compact width) overlays the top of the page, so the content starts
  // under it and scrolls up behind its scrim. 0 whenever it sits in flow.
  content: 'flex flex-col gap-4 [padding-top:var(--page-header-offset)]',
  // Bottom padding tracks the compact nav bar + safe area (RFC 0030 §5), plus PageHeader's
  // compact action bar while one is on screen (`--bottom-action-bar-height`, 0 otherwise) — and
  // no more: the content scrolls under the floating bar to the screen edge, the way a native list
  // does, and the last row stops its usual 1rem above whatever bar is there. At regular width
  // there is no bar, so nothing marks where the page ends: 1rem read as content cut off at the
  // window edge. Desktop leaves a 3rem run-out instead — still with the safe area on top, since an
  // installed iPad app has a home indicator.
  padded:
    'px-4 md:px-6 md:pt-2 [padding-bottom:calc(1rem+var(--content-bottom-inset)+var(--bottom-action-bar-height))] md:[padding-bottom:calc(3rem+var(--safe-bottom))]',
  // `fill` opts out of the scroll area, not out of the compact bars. A full-height page
  // (calendar grid, canvas, board) lays itself out inside this box, so if the box runs to the
  // bottom edge its last row sits under the bar — and the page has no supported way to find out
  // how much room the bars take. Reserve it here, once. At regular width the inset is 0.
  fill: '[padding-top:var(--page-header-offset)] [padding-bottom:calc(var(--content-bottom-inset)+var(--bottom-action-bar-height))]',
}

interface MainProps {
  children: ReactNode
  /** Remove the default horizontal padding for edge-to-edge / full-width content (e.g. chat, full-bleed panels). */
  flush?: boolean
  /** Skip ScrollArea and stretch to full height — for panels that manage their own layout (e.g. canvas/diagram views) */
  fill?: boolean
  /** The scrolling element — `<Page>` reads it to fade in its header's hairline. Not set under `fill`. */
  viewportRef?: Ref<HTMLDivElement>
}

export function Main({ children, flush = false, fill = false, viewportRef }: MainProps) {
  if (fill) {
    return (
      // `<main>`, like the padded branch: `fill` is a layout choice, and the page does not stop
      // being the document's main landmark because it manages its own scrolling.
      <main
        id={MAIN_ID}
        tabIndex={-1}
        className={cn(s.root, 'flex flex-col outline-none', s.fill)}
        data-component="Main"
        data-part="fill"
      >
        {children}
      </main>
    )
  }
  return (
    // `fit` is required: Radix's viewport wraps children in a `display: table` div that sizes
    // to content, so without it a wide child (e.g. a many-column table) stretches the whole
    // page past the viewport instead of scrolling inside its own container.
    <ScrollArea className={s.root} fit viewportRef={viewportRef}>
      <main
        id={MAIN_ID}
        tabIndex={-1}
        className={cn(s.content, 'outline-none', !flush && s.padded)}
        data-component="Main"
      >
        {children}
      </main>
    </ScrollArea>
  )
}
