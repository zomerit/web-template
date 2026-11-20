import { cn, kitMessages } from '@internal/lib'
import { ChevronLeft, ChevronRight } from '@internal/ui/icons'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'

const s = {
  // A round floating button in a bottom corner, where a thumb holding a tablet already rests.
  // Only where there is a touch screen: a mouse has the column's edge to drag, and the ribbon it
  // leaves behind to click. Clear of the home indicator on an iPad.
  root: (side: 'hide' | 'show') =>
    cn(
      'hidden any-pointer-coarse:flex absolute z-float size-12 items-center justify-center rounded-full cursor-pointer',
      'bottom-[max(0.75rem,var(--safe-bottom))]',
      'bg-surface text-foreground border border-border dark:border-border-strong shadow-overlay',
      'hover:bg-muted active:scale-[0.92] transition-[background-color,transform] duration-fast',
      'outline-none focus-visible:ring-2 focus-visible:ring-ring',
      side === 'hide'
        ? 'end-3'
        : 'start-3 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:duration-base'
    ),
}

interface SidebarToggleProps {
  /** `hide` sits in the Sidebar's bottom right corner; `show` in the page's bottom left, once the Sidebar is away. */
  side: 'hide' | 'show'
  onClick: () => void
}

/**
 * At regular width the Sidebar is a column beside Main, put away by dragging its edge to the
 * left — a gesture a finger on a tablet doesn't find. So under a finger each state carries a
 * round arrow button: one on the Sidebar that sends it away, one on the page that brings it back.
 */
export function SidebarToggle({ side, onClick }: SidebarToggleProps) {
  return (
    <Button
      type="button"
      unstyled
      aria-label={side === 'hide' ? kitMessages().layout.hideSidebar : kitMessages().layout.showSidebar}
      className={s.root(side)}
      onClick={onClick}
      data-component="SidebarToggle"
      data-part={side}
    >
      <Icon icon={side === 'hide' ? ChevronLeft : ChevronRight} size="lg" />
    </Button>
  )
}
