import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from 'react'
import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { cn, useDirection } from '@internal/lib'
import { InlineSubmenuContext, type InlineSubmenuState } from './InlineSubmenuContext'

interface InlineSubmenuProps {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  children?: ReactNode
}

/**
 * A submenu that opens in place: its choices appear in the menu itself, under the row that opens
 * them. Radix only ever puts a submenu to the left or the right of its menu. A phone has no room on
 * either side, so there part of it ended up past the edge of the screen.
 *
 * Shared by `DropdownMenu` and `ContextMenu`, which use it below 768px and Radix's own above. Each
 * draws the row with its own Radix item and `useInlineSubmenuRow`.
 */
export function InlineSubmenu({
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  children,
}: InlineSubmenuProps) {
  const [ownOpen, setOwnOpen] = useState(defaultOpen)
  const rowId = useId()
  const rowRef = useRef<HTMLDivElement>(null)
  const choicesId = useId()
  const choicesRef = useRef<HTMLDivElement>(null)

  const open = controlledOpen ?? ownOpen
  const setOpen = (next: boolean) => {
    if (next === open) return
    setOwnOpen(next)
    onOpenChange?.(next)
  }

  // The menu closes with its submenu still open when a choice is picked. The row is gone by then; in
  // development StrictMode also runs this clean-up right after mounting, with the row still there.
  const closeWithMenu = useEffectEvent(() => setOpen(false))
  useEffect(() => {
    const row = rowRef.current
    return () => {
      if (!row?.isConnected) closeWithMenu()
    }
  }, [])

  return (
    <InlineSubmenuContext value={{ open, setOpen, rowId, rowRef, choicesId, choicesRef }}>
      {children}
    </InlineSubmenuContext>
  )
}

// How Radix places and dismisses a submenu that floats beside its row: nothing a plain element takes.
const FLOATING_PROPS = new Set([
  'align',
  'alignOffset',
  'arrowPadding',
  'asChild',
  'avoidCollisions',
  'collisionBoundary',
  'collisionPadding',
  'forceMount',
  'hideWhenDetached',
  'loop',
  'onEscapeKeyDown',
  'onFocusOutside',
  'onInteractOutside',
  'onPointerDownOutside',
  'sideOffset',
  'sticky',
  'updatePositionStrategy',
])

// The menu's own border and padding: the gap to keep above the row and below the last choice.
const MENU_EDGE = 5

/**
 * The choices of an `InlineSubmenu`. They are items of the menu around them, so the up and down
 * arrows run through every row on screen.
 */
export function InlineSubmenuContent({
  submenu: { open, setOpen, rowId, rowRef, choicesId, choicesRef },
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<'div'> & { submenu: InlineSubmenuState }) {
  const rtl = useDirection() === 'rtl'

  // In a menu that scrolls, the choices may open below the fold. Bring them up, as far as their own
  // row stays on screen. Not with `scrollIntoView`, which may also move the page behind the menu.
  useLayoutEffect(() => {
    const row = rowRef.current
    const choices = choicesRef.current
    const menu = choices?.closest('[data-radix-menu-content]')
    if (!open || !row || !choices || !menu) return
    const { top, bottom } = menu.getBoundingClientRect()
    const hidden = choices.getBoundingClientRect().bottom + MENU_EDGE - bottom
    const room = row.getBoundingClientRect().top - MENU_EDGE - top
    if (hidden > 0) menu.scrollTop += Math.min(hidden, room)
  }, [open, rowRef, choicesRef])

  if (!open) return null
  return (
    <div
      id={choicesId}
      aria-labelledby={rowId}
      {...Object.fromEntries(Object.entries(props).filter(([name]) => !FLOATING_PROPS.has(name)))}
      ref={choicesRef}
      role="menu"
      aria-orientation="vertical"
      data-state="open"
      className={cn(
        className,
        // The line runs under the row's icon, and the choices line up with the row's label.
        'ms-5 ps-[3px] border-s border-border',
        // The caller sized a floating panel. Here the menu around it sets the width, and scrolls.
        'w-auto! min-w-0! max-w-none! h-auto! max-h-none! overflow-visible!'
      )}
      onKeyDown={(event) => {
        props.onKeyDown?.(event)
        if (event.defaultPrevented || event.key !== (rtl ? 'ArrowRight' : 'ArrowLeft')) return
        event.preventDefault()
        setOpen(false)
        rowRef.current?.focus()
      }}
    >
      {children}
    </div>
  )
}
