import { createContext, useContext, useRef, useState } from 'react'
import type { ReactNode, ComponentPropsWithoutRef } from 'react'
import * as Radix from '@radix-ui/react-dialog'
import { Drawer } from 'vaul'
import { cn, useIsMobile, useLayoutClass } from '@internal/lib'
import { NotificationBar } from './NotificationBar'
import type { NotificationBarProps } from './NotificationBar'
import { createNotificationStore } from '../layout/notifications/notification-store'
import { NotificationArea } from '../layout/notifications/NotificationArea'
import { NotificationSurfaceContext } from '../layout/notifications/NotificationSurfaceContext'
import { useNotification, useSurfaceNotifications } from '../layout/notifications/use-notification'
import type { MaybeNotification, NotificationItem } from './notification-item'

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

// Detent → vaul snapPoints. Only `medium` (half height, drag up to full) needs them. vaul
// translates the sheet down by `(1 - snapPoint) × viewport` whatever the sheet's own height is,
// and while that offset is non-zero every swipe drags the sheet instead of scrolling it — so a
// single-height detent given a snap point (e.g. `large` → 0.92) clips its bottom and can't scroll.
// The other detents size the sheet with CSS (`detentHeight`) and sit at offset 0.
function detentSnapPoints(d: SheetDetent): (number | string)[] | undefined {
  return d === 'medium' ? [0.5, 1] : undefined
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
  /**
   * Notifications about the whole dialog, pinned above its scrolling body (RFC 0125). Falsy
   * entries are skipped, so conditions read inline: `notifications={[error && {…}]}`.
   */
  notifications?: MaybeNotification[]
}

// `dvh`, not `vh`: on a phone `vh` is the viewport with the browser toolbars hidden, so a `92vh`
// sheet runs under the visible toolbar and its last rows can't be reached.
const detentHeight: Record<SheetDetent, string> = {
  content: 'max-h-[92dvh]', // content sizes itself; cap remains the safety
  // Full height: the 0.5 snap point shows its top half, dragging up reveals the rest.
  medium: 'h-[calc(100dvh-var(--safe-top))]',
  large: 'max-h-[92dvh]',
  full: 'h-[calc(100dvh-var(--safe-top))]',
}

export function DialogContent({
  children,
  className,
  notifications,
  onPointerDownOutside,
  ...props
}: DialogContentProps) {
  const { isMobile, detent } = useContext(MobileContext)
  const contentRef = useRef<HTMLDivElement>(null)
  const [store] = useState(createNotificationStore)
  useSurfaceNotifications(store, notifications ?? [])
  const area = <NotificationArea store={store} surfaceRef={contentRef} label="Dialog notifications" />

  if (isMobile) {
    return (
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-overlay bg-overlay" />
        <Drawer.Content
          ref={contentRef}
          className={cn(
            'fixed inset-x-0 bottom-0 z-modal mt-24 flex flex-col outline-none',
            detentHeight[detent],
            'bg-surface border-t border-border rounded-t-xl px-6 pb-[calc(1.5rem+var(--safe-bottom,0px))] pt-3',
            className
          )}
          // vaul keeps focus on the opener by default, which then sits inside the aria-hidden app
          // root. Focus the sheet itself (not its first control, which would pop the keyboard).
          onOpenAutoFocus={(e) => (e.currentTarget as HTMLElement).focus({ preventScroll: true })}
        >
          <div aria-hidden className="mx-auto mb-4 h-1.5 w-12 shrink-0 rounded-full bg-border" />
          <NotificationSurfaceContext value={store}>
            <div className="shrink-0 pb-4 empty:hidden">{area}</div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
          </NotificationSurfaceContext>
        </Drawer.Content>
      </Drawer.Portal>
    )
  }

  return (
    <Radix.Portal>
      <Radix.Overlay className="fixed inset-0 z-overlay bg-overlay data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
      <Radix.Content
        ref={contentRef}
        className={cn(
          'fixed left-1/2 top-1/2 z-modal -translate-x-1/2 -translate-y-1/2',
          // A short window (or zoomed text) scrolls the dialog rather than cutting it off.
          'w-[calc(100vw-2rem)] max-w-lg max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden bg-surface border border-border rounded-xl shadow-modal p-0 outline-none',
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
        <NotificationSurfaceContext value={store}>
          <div className="shrink-0 px-6 pt-6 empty:hidden">{area}</div>
          <div className="min-h-0 flex-1 overflow-y-auto p-6 [div:not(:empty)+&]:pt-4">{children}</div>
        </NotificationSurfaceContext>
      </Radix.Content>
    </Radix.Portal>
  )
}

/**
 * @deprecated Use the `notifications` prop of `DialogContent` or `useNotification()` (RFC 0125).
 *
 * The dialog's one message about the whole task — a failed submit, a change in progress, a result.
 * Always the first child of `DialogContent`, above `DialogHeader`, so every dialog shows it in the
 * same place with the same gap.
 */
export function DialogNotification({ className, ...props }: NotificationBarProps) {
  // Posts to the dialog's area. A call with `actions` or `icon` (nodes the item can't carry)
  // keeps drawing inline until it is migrated.
  const { type, title, children, onClose, actions, icon } = props
  const inline = actions != null || icon != null || (title != null && typeof title !== 'string') || !!props.role
  useNotification(inline ? null : ({ type, title, message: children, onClose } as NotificationItem))
  return inline ? <NotificationBar className={cn('mb-4', className)} {...props} /> : null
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
