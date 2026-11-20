import { Drawer } from 'vaul'
import { cn } from '@internal/lib'
import { Icon } from '../Icon'
import type { ItemAction } from './ItemActions'
import { tourNoClickIf } from '../../tour/anchors'

const s = {
  overlay: 'fixed inset-0 z-overlay bg-overlay',
  sheet:
    'fixed inset-x-0 bottom-0 z-modal flex max-h-[92dvh] flex-col outline-none bg-surface border-t border-border rounded-t-xl px-2 pt-3 pb-[max(0.5rem,var(--safe-bottom))]',
  handle: 'mx-auto mb-3 h-1.5 w-12 shrink-0 rounded-full bg-border',
  title: 'px-3 pb-2 text-sm font-semibold text-muted-foreground truncate',
  list: 'min-h-0 flex-1 overflow-y-auto',
  action: (destructive?: boolean) =>
    cn(
      'tap-target flex w-full min-h-12 items-center gap-3 px-3 rounded-lg text-base text-start outline-none transition-colors',
      'focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-50 disabled:pointer-events-none',
      destructive ? 'text-destructive active:bg-destructive-subtle' : 'text-foreground active:bg-muted'
    ),
}

interface ActionSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  label: string
  actions: ItemAction[]
}

/** `ItemActions` under a finger: the row's actions in a sheet from the bottom, headed by the item. */
export function ActionSheet({ open, onOpenChange, title, label, actions }: ActionSheetProps) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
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
          <Drawer.Title className={s.title}>{title}</Drawer.Title>
          <div role="group" aria-label={label} className={s.list}>
            {actions.map((a) => (
              <button
                key={a.id}
                type="button"
                disabled={a.disabled}
                className={s.action(a.destructive)}
                {...tourNoClickIf(a.destructive)}
                onClick={() => {
                  onOpenChange(false)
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
  )
}
