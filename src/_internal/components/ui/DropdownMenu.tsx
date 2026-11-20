import type { ReactNode, ComponentPropsWithoutRef } from 'react'
import * as Radix from '@radix-ui/react-dropdown-menu'
import { cn } from '@internal/lib'
import { Icon } from './Icon'
import { ChevronRight } from './icons'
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

export function DropdownMenuContent({ children, className, collisionPadding = 8, ...props }: DropdownMenuContentProps) {
  return (
    <Radix.Portal>
      <Radix.Content
        collisionPadding={collisionPadding}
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

export function DropdownMenuSub(props: ComponentPropsWithoutRef<typeof Radix.Sub>) {
  return <Radix.Sub {...props} />
}

/** The row that opens a submenu — a regular item with a chevron at the end. */
export function DropdownMenuSubTrigger({
  children,
  className,
  ...props
}: ComponentPropsWithoutRef<typeof Radix.SubTrigger> & { children: ReactNode }) {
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
  return (
    <Radix.Portal>
      <Radix.SubContent
        collisionPadding={collisionPadding}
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
