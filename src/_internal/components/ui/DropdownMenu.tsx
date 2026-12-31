import { useContext, type ReactNode, type ComponentPropsWithoutRef } from 'react'
import * as Radix from '@radix-ui/react-dropdown-menu'
import { cn, useLayoutClass } from '@internal/lib'
import { Icon } from './Icon'
import { ChevronRight } from './icons'
import { InlineSubmenu, InlineSubmenuContent } from './inline-submenu/InlineSubmenu'
import { InlineSubmenuContext } from './inline-submenu/InlineSubmenuContext'
import { useInlineSubmenuRow } from './inline-submenu/use-inline-submenu-row'
import { usePopperSide } from './popper-side'
import { useSafeAreaPadding } from './safe-area-padding'
import { tourNoClickIf } from '../tour/anchors'

// One row geometry for every item kind. 32px under a mouse, 44px under a finger (WCAG 2.5.5
// target size — keyed to the pointer, not the width, so a tablet gets it too). Keyboard focus is
// an inset ring: the highlight fill alone is ~1.1:1 against the menu (WCAG 2.4.13).
const ITEM =
  'flex min-h-8 pointer-coarse:min-h-11 items-center gap-2 px-3 py-1.5 text-sm rounded-md cursor-pointer select-none outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring data-[disabled]:opacity-50 data-[disabled]:pointer-events-none'

export function DropdownMenu(props: ComponentPropsWithoutRef<typeof Radix.Root>) {
  return <Radix.Root {...props} />
}

export function DropdownMenuTrigger(props: ComponentPropsWithoutRef<typeof Radix.Trigger>) {
  return <Radix.Trigger {...props} />
}

interface DropdownMenuContentProps extends ComponentPropsWithoutRef<typeof Radix.Content> {
  children: ReactNode
}

export function DropdownMenuContent({
  children,
  className,
  side,
  collisionPadding = 8,
  ...props
}: DropdownMenuContentProps) {
  const safePadding = useSafeAreaPadding(collisionPadding)
  return (
    <Radix.Portal>
      <Radix.Content
        side={usePopperSide(side)}
        collisionPadding={safePadding}
        className={cn(
          // Never wider or taller than the screen leaves room for: a long menu scrolls.
          'z-popover min-w-[160px] max-w-[calc(100vw-16px)] max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-y-auto bg-surface-raised border border-border rounded-lg shadow-overlay p-1 outline-none',
          className
        )}
        {...props}
      >
        {children}
      </Radix.Content>
    </Radix.Portal>
  )
}

export function DropdownMenuLabel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <Radix.Label
      className={cn('px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-subtle-foreground', className)}
    >
      {children}
    </Radix.Label>
  )
}

export function DropdownMenuSeparator({ className }: { className?: string }) {
  return <Radix.Separator className={cn('my-1 h-px bg-border-strong', className)} />
}

interface DropdownMenuItemProps extends ComponentPropsWithoutRef<typeof Radix.Item> {
  destructive?: boolean
}

export function DropdownMenuItem({ destructive, className, ...props }: DropdownMenuItemProps) {
  return (
    <Radix.Item
      className={cn(
        ITEM,
        destructive
          ? 'text-destructive data-[highlighted]:bg-destructive-subtle'
          : 'text-foreground data-[highlighted]:bg-muted',
        className
      )}
      {...tourNoClickIf(destructive)}
      {...props}
    />
  )
}

interface DropdownMenuCheckboxItemProps extends ComponentPropsWithoutRef<typeof Radix.CheckboxItem> {
  indicator?: ReactNode
}

/** An on/off setting in a menu — announced as a checkbox, with its tick at the end of the row. */
export function DropdownMenuCheckboxItem({ children, indicator, className, ...props }: DropdownMenuCheckboxItemProps) {
  return (
    <Radix.CheckboxItem className={cn(ITEM, 'text-foreground data-[highlighted]:bg-muted', className)} {...props}>
      {children}
      <Radix.ItemIndicator className="ms-auto">
        <span aria-hidden className="text-primary text-xs">
          {indicator ?? '✓'}
        </span>
      </Radix.ItemIndicator>
    </Radix.CheckboxItem>
  )
}

export function DropdownMenuRadioGroup(props: ComponentPropsWithoutRef<typeof Radix.RadioGroup>) {
  return <Radix.RadioGroup {...props} />
}

interface DropdownMenuRadioItemProps extends ComponentPropsWithoutRef<typeof Radix.RadioItem> {
  indicator?: ReactNode
}

export function DropdownMenuRadioItem({ children, indicator, className, ...props }: DropdownMenuRadioItemProps) {
  return (
    <Radix.RadioItem className={cn(ITEM, 'text-foreground data-[highlighted]:bg-muted', className)} {...props}>
      {children}
      <Radix.ItemIndicator className="ms-auto">
        <span aria-hidden className="text-primary text-xs">
          {indicator ?? '✓'}
        </span>
      </Radix.ItemIndicator>
    </Radix.RadioItem>
  )
}

/** A menu inside a menu: beside it, or on a phone in place, under the row that opens it. */
export function DropdownMenuSub(props: ComponentPropsWithoutRef<typeof Radix.Sub>) {
  const compact = useLayoutClass().widthClass === 'compact'
  return compact ? <InlineSubmenu {...props} /> : <Radix.Sub {...props} />
}

/** The row that opens a submenu — a regular item with a chevron at the end. */
export function DropdownMenuSubTrigger({
  children,
  className,
  ...props
}: ComponentPropsWithoutRef<typeof Radix.SubTrigger> & { children: ReactNode }) {
  const inline = useInlineSubmenuRow(props)
  if (inline) {
    return (
      <Radix.Item className={cn(ITEM, 'text-foreground data-[highlighted]:bg-muted', className)} {...inline.rowProps}>
        {children}
        <Icon
          icon={ChevronRight}
          size="sm"
          className={cn(
            'ms-auto text-subtle-foreground transition-transform duration-fast',
            inline.open && 'rotate-90 rtl:-rotate-90'
          )}
        />
      </Radix.Item>
    )
  }
  return (
    <Radix.SubTrigger
      className={cn(ITEM, 'text-foreground data-[highlighted]:bg-muted data-[state=open]:bg-muted', className)}
      {...props}
    >
      {children}
      <Icon icon={ChevronRight} size="sm" className="ms-auto text-subtle-foreground" />
    </Radix.SubTrigger>
  )
}

export function DropdownMenuSubContent({
  children,
  className,
  collisionPadding = 8,
  ...props
}: ComponentPropsWithoutRef<typeof Radix.SubContent> & { children: ReactNode }) {
  const safePadding = useSafeAreaPadding(collisionPadding)
  const inline = useContext(InlineSubmenuContext)
  if (inline) {
    return (
      <InlineSubmenuContent submenu={inline} className={className} {...props}>
        {children}
      </InlineSubmenuContent>
    )
  }
  return (
    <Radix.Portal>
      <Radix.SubContent
        collisionPadding={safePadding}
        className={cn(
          'z-popover min-w-[160px] max-w-[calc(100vw-16px)] max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-y-auto bg-surface-raised border border-border rounded-lg shadow-overlay p-1 outline-none',
          className
        )}
        {...props}
      >
        {children}
      </Radix.SubContent>
    </Radix.Portal>
  )
}
