import { createContext, useContext, useState } from 'react'
import type { ReactNode } from 'react'
import { cn, useLayoutClass, useLongPress } from '@internal/lib'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../DropdownMenu'
import { Icon } from '../Icon'
import { IconButton } from '../IconButton'
import { MoreHoriz } from '../icons'
import type { AppIcon } from '../icons'
import { ActionSheet } from './ActionSheet'
import { SwipeRow } from './SwipeRow'

export interface ItemAction {
  id: string
  label: string
  icon?: AppIcon
  onSelect: () => void
  destructive?: boolean
  disabled?: boolean
  /** Leave the action out (e.g. "Done" on an item that is already done) without a conditional array. */
  hidden?: boolean
  /**
   * Also reveal it by swiping the row left on a touch screen, as on iOS. Keep it to the one or
   * two actions used most; the rest stay in the menu. Buttons appear in the actions' order.
   */
  swipe?: boolean
}

interface ItemActionsProps {
  actions: ItemAction[]
  /** Accessible name of the `⋯` trigger — "Topic actions". */
  label: string
  /** Heading of the action sheet, so the user sees which item it acts on — usually its name. */
  title?: string
  /** The row. Put `<ItemActionsTrigger />` inside it where the `⋯` belongs. */
  children: ReactNode
}

type Ctx = { open: boolean; setOpen: (open: boolean) => void; sheet: boolean; label: string }
const ItemActionsContext = createContext<Ctx | null>(null)

const s = {
  // No callout or text selection under a held finger (iOS).
  hold: '[-webkit-touch-callout:none] pointer-coarse:select-none',
  // `display: contents` — the wrapper exists for its event handlers only; the row keeps its own
  // place in the list's flex/grid.
  root: 'contents',
  // The row paints as pressed while a finger rests on it and while its actions are open, so the
  // user sees which item the sheet or menu acts on — a touch screen has no hover to show it.
  // `!` beats the row's own background; the row is the wrapper's child (the swipe track's under
  // a `SwipeRow`).
  held: '[&[data-held]>*]:bg-muted! [&[data-held]>[data-part=track]>*]:bg-muted!',
}

/**
 * A list row's actions, drawn for the device. Under a mouse the `⋯` appears on hover and opens a
 * `DropdownMenu`. Under a finger — or at compact width — they open as a bottom action sheet, from
 * the `⋯` or from touch-and-hold anywhere on the row, and actions marked `swipe` are also revealed
 * by swiping the row left.
 *
 * ```tsx
 * <ItemActions label="Topic actions" title={topic.name} actions={actions}>
 *   <Row … trailing={<ItemActionsTrigger />} />
 * </ItemActions>
 * ```
 */
export function ItemActions({ actions, label, title, children }: ItemActionsProps) {
  const [open, setOpen] = useState(false)
  const { widthClass, pointer } = useLayoutClass()
  const touch = pointer === 'coarse'
  // A finger gets the sheet at any width: a touch-and-hold has no `⋯` to anchor a menu to.
  const sheet = touch || widthClass === 'compact'
  const [pressing, setPressing] = useState(false)
  const longPress = useLongPress(() => setOpen(true), { onPressChange: setPressing })
  const held = pressing || open
  const visible = actions.filter((a) => !a.hidden)
  const swipe = visible.filter((a) => a.swipe)

  const row = sheet ? (
    children
  ) : (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      {children}
      <DropdownMenuContent align="end">
        {visible.map((a) => (
          <DropdownMenuItem key={a.id} destructive={a.destructive} disabled={a.disabled} onSelect={a.onSelect}>
            {a.icon && <Icon icon={a.icon} size="sm" />}
            <span>{a.label}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )

  return (
    <ItemActionsContext.Provider value={{ open, setOpen, sheet, label }}>
      {touch && swipe.length > 0 ? (
        <SwipeRow actions={swipe} longPress={longPress} held={held} className={cn(s.hold, s.held)}>
          {row}
        </SwipeRow>
      ) : (
        <div
          data-component="ItemActions"
          data-held={held || undefined}
          className={cn(s.root, s.hold, s.held)}
          {...longPress}
        >
          {row}
        </div>
      )}

      {sheet && (
        <ActionSheet open={open} onOpenChange={setOpen} title={title ?? label} label={label} actions={visible} />
      )}
    </ItemActionsContext.Provider>
  )
}

interface ItemActionsTriggerProps {
  /** `MoreHoriz` (`⋯`) by default; pass `MoreVert` from `@/icons` for a vertical `⋮`. */
  icon?: AppIcon
  size?: 'sm' | 'md'
  className?: string
  /**
   * Under a mouse, while the row isn't hovered: `fade` (default) hides the `⋯` but keeps its
   * space, so the label never reflows; `collapse` gives the space back to the row.
   */
  idle?: 'fade' | 'collapse'
  /**
   * On a touch screen: `visible` (default) keeps the `⋯` on screen; `hidden` leaves
   * touch-and-hold and swipe as the way in. A hidden `⋯` stays in reach of a screen reader and
   * a keyboard, and shows itself when focused.
   */
  touch?: 'visible' | 'hidden'
}

/** The `⋯` button of an `<ItemActions>` row. Opening it never also selects the row. */
export function ItemActionsTrigger({
  icon = MoreHoriz,
  size = 'sm',
  className,
  idle = 'fade',
  touch = 'visible',
}: ItemActionsTriggerProps) {
  const ctx = useContext(ItemActionsContext)
  if (!ctx) throw new Error('<ItemActionsTrigger> must be inside <ItemActions>')

  const button = (
    <IconButton
      icon={icon}
      size={size}
      aria-label={ctx.label}
      className={cn(
        idle === 'collapse' ? 'hover-collapse' : 'hover-reveal',
        touch === 'hidden' && 'touch-hidden',
        className
      )}
      // The row is usually clickable itself: keep this press from selecting it or starting a long press.
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        if (ctx.sheet) ctx.setOpen(true)
      }}
      {...(ctx.sheet && {
        'aria-haspopup': 'dialog' as const,
        'aria-expanded': ctx.open,
        'data-state': ctx.open ? 'open' : 'closed',
      })}
    />
  )
  return ctx.sheet ? button : <DropdownMenuTrigger asChild>{button}</DropdownMenuTrigger>
}
