import { createContext, useContext, useRef } from 'react'
import type { ReactNode, ComponentPropsWithoutRef } from 'react'
import * as Radix from '@radix-ui/react-dialog'
import { Drawer } from 'vaul'
import { cn, useIsMobile, useLayoutClass } from '@internal/lib'
import { NotificationBar } from './NotificationBar'
import type { NotificationBarProps } from './NotificationBar'

/** Bottom-sheet height presets at compact width (RFC 0030 §6). */
export type SheetDetent = 'content' | 'medium' | 'large' | 'full'

// On mobile we render a bottom drawer (vaul) instead of a centered modal
// (Radix). Both libraries are context-driven, so the choice has to be made at
// the Root and shared with every sub-component — a CSS-only swap is impossible
// because Title/Description/Close read context from their own library's Root.
const MobileContext = createContext<{ isMobile: boolean; detent: SheetDetent }>({
  isMobile: false,
  detent: 'large',
})

// Detent → vaul snapPoints. vaul accepts fractions of the viewport and CSS-length
// strings; `content` omits snapPoints so the drawer fits its content.
function detentSnapPoints(d: SheetDetent): (number | string)[] | undefined {
  switch (d) {
    case 'content':
      return undefined
    case 'medium':
      return [0.5, 1]
    case 'large':
      return [0.92]
    case 'full':
      return [1]
  }
}

export function Dialog({
  mobileDetent = 'large',
  ...props
}: ComponentPropsWithoutRef<typeof Radix.Root> & { mobileDetent?: SheetDetent }) {
  const isMobile = useIsMobile()
  const { heightClass } = useLayoutClass()
  // Landscape phone: demote `medium` to content height so it isn't taller than the viewport.
  const effectiveDetent: SheetDetent = mobileDetent === 'medium' && heightClass === 'compact' ? 'content' : mobileDetent

  if (isMobile) {
    return (
      <MobileContext.Provider value={{ isMobile: true, detent: effectiveDetent }}>
        <Drawer.Root {...props} snapPoints={detentSnapPoints(effectiveDetent)} />
      </MobileContext.Provider>
    )
  }
  return (
    <MobileContext.Provider value={{ isMobile: false, detent: effectiveDetent }}>
      <Radix.Root {...props} />
    </MobileContext.Provider>
  )
}

export function DialogTrigger(props: ComponentPropsWithoutRef<typeof Radix.Trigger>) {
  const { isMobile } = useContext(MobileContext)
  const Comp = isMobile ? Drawer.Trigger : Radix.Trigger
  return <Comp {...props} />
}

export function DialogClose(props: ComponentPropsWithoutRef<typeof Radix.Close>) {
  const { isMobile } = useContext(MobileContext)
  const Comp = isMobile ? Drawer.Close : Radix.Close
  return <Comp {...props} />
}

interface DialogContentProps extends ComponentPropsWithoutRef<typeof Radix.Content> {
  children: ReactNode
}

const detentHeight: Record<SheetDetent, string> = {
  content: 'max-h-[92vh]', // content sizes itself; cap remains the safety
  medium: 'h-[50vh] max-h-[50vh]',
  large: 'max-h-[92vh]',
  full: 'h-[calc(100vh-var(--safe-top))] max-h-[calc(100vh-var(--safe-top))]',
}

export function DialogContent({ children, className, onPointerDownOutside, ...props }: DialogContentProps) {
  const { isMobile, detent } = useContext(MobileContext)
  const contentRef = useRef<HTMLDivElement>(null)

  if (isMobile) {
    return (
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-overlay" />
        <Drawer.Content
          className={cn(
            'fixed inset-x-0 bottom-0 z-50 mt-24 flex flex-col outline-none',
            detentHeight[detent],
            'bg-surface border-t border-border rounded-t-xl px-6 pb-6 pt-3',
            className
          )}
          // vaul keeps focus on the opener by default, which then sits inside the aria-hidden app
          // root. Focus the sheet itself (not its first control, which would pop the keyboard).
          onOpenAutoFocus={(e) => (e.currentTarget as HTMLElement).focus({ preventScroll: true })}
        >
          <div aria-hidden className="mx-auto mb-4 h-1.5 w-12 shrink-0 rounded-full bg-border" />
          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        </Drawer.Content>
      </Drawer.Portal>
    )
  }

  return (
    <Radix.Portal>
      <Radix.Overlay className="fixed inset-0 z-50 bg-overlay data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
      <Radix.Content
        ref={contentRef}
        className={cn(
          'fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2',
          // A short window (or zoomed text) scrolls the dialog rather than cutting it off.
          'w-[calc(100vw-2rem)] max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto bg-surface border border-border rounded-xl shadow-xl p-6 outline-none',
          'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95',
          className
        )}
        onPointerDownOutside={(event) => {
          // Radix defers a dialog's outside-press dismissal to the following `click`.
          // While a portalled popup (Select, DropdownMenu, Popover) is open it sets the
          // dialog content to `pointer-events: none`, so a press *inside* the dialog
          // lands on the overlay and counts as "outside"; by the time the deferred click
          // resolves, the popup has closed and the dialog dismisses itself. Ignore any
          // outside press whose coordinates fall within the content box.
          const { clientX, clientY } = event.detail.originalEvent
          const rect = contentRef.current?.getBoundingClientRect()
          const insideContent =
            !!rect && clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom
          if (insideContent) event.preventDefault()
          onPointerDownOutside?.(event)
        }}
        {...props}
      >
        {children}
      </Radix.Content>
    </Radix.Portal>
  )
}

/**
 * The dialog's one message about the whole task — a failed submit, a change in progress, a result.
 * Always the first child of `DialogContent`, above `DialogHeader`, so every dialog shows it in the
 * same place with the same gap.
 */
export function DialogNotification({ className, ...props }: NotificationBarProps) {
  return <NotificationBar className={cn('mb-4', className)} {...props} />
}

export function DialogHeader({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('flex flex-col gap-1 mb-4', className)}>{children}</div>
}

export function DialogTitle({ children, className }: { children: ReactNode; className?: string }) {
  const { isMobile } = useContext(MobileContext)
  const Title = isMobile ? Drawer.Title : Radix.Title
  return <Title className={cn('text-base font-semibold text-foreground', className)}>{children}</Title>
}

export function DialogDescription({ children, className }: { children: ReactNode; className?: string }) {
  const { isMobile } = useContext(MobileContext)
  const Description = isMobile ? Drawer.Description : Radix.Description
  return <Description className={cn('text-sm text-muted-foreground', className)}>{children}</Description>
}

export function DialogFooter({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('flex justify-end gap-2 mt-6', className)}>{children}</div>
}
