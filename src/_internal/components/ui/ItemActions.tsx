import { createContext, useContext, useState } from 'react'
import type { ReactNode } from 'react'
import { Drawer } from 'vaul'
import { cn, useLayoutClass, useLongPress } from '@internal/lib'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './DropdownMenu'
import { Icon } from './Icon'
import { IconButton } from './IconButton'
import { MoreHoriz } from './icons'
import type { AppIcon } from './icons'

export interface ItemAction {
  id: string
  label: string
  icon?: AppIcon
  onSelect: () => void
  destructive?: boolean
  disabled?: boolean
  /** Leave the action out (e.g. "Done" on an item that is already done) without a conditional array. */
  hidden?: boolean
}

interface ItemActionsProps {
  actions: ItemAction[]
  /** Accessible name of the `⋯` trigger — "Topic actions". */
  label: string
  /** Heading of the phone action sheet, so the user sees which item it acts on — usually its name. */
  title?: string
  /** The row. Put `<ItemActionsTrigger />` inside it where the `⋯` belongs. */
  children: ReactNode
}

type Ctx = { open: boolean; setOpen: (open: boolean) => void; sheet: boolean; label: string }
const ItemActionsContext = createContext<Ctx | null>(null)

const s = {
  // `display: contents` — the wrapper exists for its event handlers only; the row keeps its own
  // place in the list's flex/grid. No callout or text selection under a held finger (iOS).
  root: 'group contents [-webkit-touch-callout:none] pointer-coarse:select-none',
  overlay: 'fixed inset-0 z-50 bg-overlay',
  sheet:
    'fixed inset-x-0 bottom-0 z-50 flex max-h-[92vh] flex-col outline-none bg-surface border-t border-border rounded-t-xl px-2 pt-3 pb-[max(0.5rem,var(--safe-bottom))]',
  handle: 'mx-auto mb-3 h-1.5 w-12 shrink-0 rounded-full bg-border',
  title: 'px-3 pb-2 text-sm font-semibold text-muted-foreground truncate',
  list: 'min-h-0 flex-1 overflow-y-auto',
  action: (destructive?: boolean) =>
    cn(
      'tap-target flex w-full min-h-12 items-center gap-3 px-3 rounded-lg text-base text-left outline-none transition-colors',
      'focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-50 disabled:pointer-events-none',
      destructive ? 'text-destructive active:bg-destructive-subtle' : 'text-foreground active:bg-muted'
    ),
}

/**
 * A list row's actions, drawn for the device: at regular width a `DropdownMenu` from the `⋯`;
 * at compact width a bottom action sheet. The `⋯` is revealed on hover where hovering exists and
 * always shown on a touch screen, and touch-and-hold anywhere on the row opens the same actions.
 *
 * ```tsx
 * <ItemActions label="Topic actions" title={topic.name} actions={actions}>
 *   <Row … trailing={<ItemActionsTrigger />} />
 * </ItemActions>
 * ```
 */
export function ItemActions({ actions, label, title, children }: ItemActionsProps) {
  const [open, setOpen] = useState(false)
  const sheet = useLayoutClass().widthClass === 'compact'
  const longPress = useLongPress(() => setOpen(true))
  const visible = actions.filter((a) => !a.hidden)

  return (
    <ItemActionsContext.Provider value={{ open, setOpen, sheet, label }}>
      <div data-component="ItemActions" className={s.root} {...longPress}>
        {sheet ? (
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
        )}
      </div>

      {sheet && (
        <Drawer.Root open={open} onOpenChange={setOpen}>
          <Drawer.Portal>
            <Drawer.Overlay className={s.overlay} />
            <Drawer.Content
              data-component="ItemActions"
              data-part="sheet"
              aria-describedby={undefined}
              className={s.sheet}
              // Focus the sheet, not the first action — see DialogContent.
              onOpenAutoFocus={(e) => (e.currentTarget as HTMLElement).focus({ preventScroll: true })}
            >
              <div aria-hidden className={s.handle} />
              <Drawer.Title className={s.title}>{title ?? label}</Drawer.Title>
              <div role="group" aria-label={label} className={s.list}>
                {visible.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    disabled={a.disabled}
                    className={s.action(a.destructive)}
                    onClick={() => {
                      setOpen(false)
                      a.onSelect()
                    }}
                  >
                    {a.icon && <Icon icon={a.icon} size="md" />}
                    <span>{a.label}</span>
                  </button>
                ))}
              </div>
            </Drawer.Content>
          </Drawer.Portal>
        </Drawer.Root>
      )}
    </ItemActionsContext.Provider>
  )
}

interface ItemActionsTriggerProps {
  /** `MoreHoriz` (`⋯`) by default; pass `MoreVert` from `@/icons` for a vertical `⋮`. */
  icon?: AppIcon
  size?: 'sm' | 'md'
  className?: string
}

/** The `⋯` button of an `<ItemActions>` row. Opening it never also selects the row. */
export function ItemActionsTrigger({ icon = MoreHoriz, size = 'sm', className }: ItemActionsTriggerProps) {
  const ctx = useContext(ItemActionsContext)
  if (!ctx) throw new Error('<ItemActionsTrigger> must be inside <ItemActions>')

  const button = (
    <IconButton
      icon={icon}
      size={size}
      aria-label={ctx.label}
      className={cn('hover-reveal', className)}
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
