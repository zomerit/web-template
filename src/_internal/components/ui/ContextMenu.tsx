import { useContext, type ReactNode, type ComponentPropsWithoutRef } from 'react'
import * as Radix from '@radix-ui/react-context-menu'
import { cn, useLayoutClass } from '@internal/lib'
import { InlineSubmenu, InlineSubmenuContent } from './inline-submenu/InlineSubmenu'
import { InlineSubmenuContext } from './inline-submenu/InlineSubmenuContext'
import { useInlineSubmenuRow } from './inline-submenu/use-inline-submenu-row'
import { useSafeAreaPadding } from './safe-area-padding'

export function ContextMenu(props: ComponentPropsWithoutRef<typeof Radix.Root>) {
  return <Radix.Root {...props} />
}

export function ContextMenuTrigger(props: ComponentPropsWithoutRef<typeof Radix.Trigger>) {
  return <Radix.Trigger {...props} />
}

interface ContextMenuContentProps extends ComponentPropsWithoutRef<typeof Radix.Content> {
  children: ReactNode
}

export function ContextMenuContent({ children, className, collisionPadding = 8, ...props }: ContextMenuContentProps) {
  return (
    <Radix.Portal>
      <Radix.Content
        collisionPadding={useSafeAreaPadding(collisionPadding)}
        className={cn(
          'z-popover min-w-[180px] max-w-[calc(100vw-16px)] max-h-[var(--radix-context-menu-content-available-height)] overflow-y-auto bg-surface-raised border border-border rounded-lg shadow-overlay p-1 outline-none',
          'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
          className
        )}
        {...props}
      >
        {children}
      </Radix.Content>
    </Radix.Portal>
  )
}

interface ContextMenuItemProps extends ComponentPropsWithoutRef<typeof Radix.Item> {
  destructive?: boolean
}

export function ContextMenuItem({ destructive, className, ...props }: ContextMenuItemProps) {
  return (
    <Radix.Item
      className={cn(
        'flex min-h-8 pointer-coarse:min-h-11 items-center gap-2 px-3 py-1.5 text-sm rounded-md cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring transition-colors duration-fast',
        destructive
          ? 'text-destructive data-[highlighted]:bg-destructive-subtle'
          : 'text-foreground data-[highlighted]:bg-muted',
        className
      )}
      {...props}
    />
  )
}

export function ContextMenuSeparator({ className, ...props }: ComponentPropsWithoutRef<typeof Radix.Separator>) {
  return <Radix.Separator className={cn('my-1 h-px bg-border-strong', className)} {...props} />
}

export function ContextMenuLabel({ className, ...props }: ComponentPropsWithoutRef<typeof Radix.Label>) {
  return (
    <Radix.Label
      className={cn('px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-subtle-foreground', className)}
      {...props}
    />
  )
}

export function ContextMenuCheckboxItem({ className, ...props }: ComponentPropsWithoutRef<typeof Radix.CheckboxItem>) {
  return (
    <Radix.CheckboxItem
      className={cn(
        'flex min-h-8 pointer-coarse:min-h-11 items-center gap-2 px-3 py-1.5 text-sm text-foreground rounded-md cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring data-[highlighted]:bg-muted transition-colors duration-fast',
        className
      )}
      {...props}
    >
      <Radix.ItemIndicator className="text-primary text-xs">✓</Radix.ItemIndicator>
    </Radix.CheckboxItem>
  )
}

/** A menu inside a menu: beside it, or on a phone in place, under the row that opens it. */
export function ContextMenuSub(props: ComponentPropsWithoutRef<typeof Radix.Sub>) {
  const compact = useLayoutClass().widthClass === 'compact'
  return compact ? <InlineSubmenu {...props} /> : <Radix.Sub {...props} />
}

export function ContextMenuSubTrigger({
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<typeof Radix.SubTrigger> & { children: ReactNode }) {
  const inline = useInlineSubmenuRow(props)
  const rowClass = cn(
    'flex min-h-8 pointer-coarse:min-h-11 items-center justify-between gap-2 px-3 py-1.5 text-sm text-foreground rounded-md cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring data-[highlighted]:bg-muted transition-colors duration-fast',
    className
  )
  if (inline) {
    return (
      <Radix.Item className={rowClass} {...inline.rowProps}>
        {children}
        <span
          aria-hidden
          className={cn(
            'text-subtle-foreground text-[10px] transition-transform duration-fast',
            inline.open && 'rotate-90 rtl:-rotate-90'
          )}
        >
          ›
        </span>
      </Radix.Item>
    )
  }
  return (
    <Radix.SubTrigger className={rowClass} {...props}>
      {children}
      <span aria-hidden className="text-subtle-foreground text-[10px]">
        ›
      </span>
    </Radix.SubTrigger>
  )
}

// Its own props, not ContextMenuContentProps: since react-context-menu 2.4 Content takes `align`
// ('center' included), which a submenu refuses.
interface ContextMenuSubContentProps extends ComponentPropsWithoutRef<typeof Radix.SubContent> {
  children: ReactNode
}

export function ContextMenuSubContent({
  children,
  className,
  collisionPadding = 8,
  ...props
}: ContextMenuSubContentProps) {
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
          'z-popover min-w-[160px] max-w-[calc(100vw-16px)] max-h-[var(--radix-context-menu-content-available-height)] overflow-y-auto bg-surface-raised border border-border rounded-lg shadow-overlay p-1 outline-none',
          'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
          className
        )}
        {...props}
      >
        {children}
      </Radix.SubContent>
    </Radix.Portal>
  )
}
