import { useRef } from 'react'
import type { MouseEvent, PointerEvent, ReactNode } from 'react'
import { cn } from '@internal/lib'
import type { LongPressHandlers } from '@internal/lib'
import { Icon } from '../Icon'
import type { ItemAction } from './ItemActions'
import { SWIPE_BUTTON_WIDTH, useSwipe } from './use-swipe'

const s = {
  // `pan-y`: the browser keeps vertical scrolling and leaves horizontal movement to the swipe.
  root: 'relative overflow-hidden rounded-lg [touch-action:pan-y]',
  track: (dragging: boolean) => cn('relative', !dragging && 'transition-transform duration-200 ease-out'),
  panel: (side: 'leading' | 'trailing', dragging: boolean) =>
    cn(
      'absolute inset-y-0 flex overflow-hidden',
      side === 'leading' ? 'left-0' : 'right-0',
      !dragging && 'transition-[width] duration-200 ease-out'
    ),
  button: (destructive?: boolean) =>
    cn(
      'tap-target flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-xs font-medium outline-none',
      'focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-50',
      destructive ? 'bg-destructive text-destructive-foreground' : 'bg-primary text-primary-foreground'
    ),
  label: 'max-w-full truncate',
}

interface SwipeRowProps {
  leading: ItemAction[]
  trailing: ItemAction[]
  /** The row's touch-and-hold handlers, run alongside the swipe's own. */
  longPress: LongPressHandlers
  className?: string
  children: ReactNode
}

/** `ItemActions` on a touch screen when some actions take `swipe`: the row slides over them. */
export function SwipeRow({ leading, trailing, longPress, className, children }: SwipeRowProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const leadingWidth = leading.length * SWIPE_BUTTON_WIDTH
  const trailingWidth = trailing.length * SWIPE_BUTTON_WIDTH
  const { offset, dragging, close, handlers } = useSwipe(rootRef, leadingWidth, trailingWidth)

  const panel = (side: 'leading' | 'trailing', actions: ItemAction[], width: number) =>
    actions.length > 0 && (
      <div
        data-part="swipe-actions"
        className={s.panel(side, dragging)}
        style={{ width }}
        // Out of reach until revealed — the ⋯ and touch-and-hold carry the same actions.
        inert={width === 0}
      >
        {actions.map((a) => (
          <button
            key={a.id}
            type="button"
            disabled={a.disabled}
            className={s.button(a.destructive)}
            onClick={() => {
              close()
              a.onSelect()
            }}
          >
            {a.icon && <Icon icon={a.icon} size="md" />}
            <span className={s.label}>{a.label}</span>
          </button>
        ))}
      </div>
    )

  return (
    <div
      ref={rootRef}
      data-component="ItemActions"
      data-part="swipe-row"
      className={cn(s.root, className)}
      onPointerDown={(e: PointerEvent) => {
        longPress.onPointerDown(e)
        handlers.onPointerDown(e)
      }}
      onPointerMove={(e: PointerEvent) => {
        longPress.onPointerMove(e)
        handlers.onPointerMove(e)
      }}
      onPointerUp={() => {
        longPress.onPointerUp()
        handlers.onPointerUp()
      }}
      onPointerCancel={() => {
        longPress.onPointerCancel()
        handlers.onPointerCancel()
      }}
      onClickCapture={(e: MouseEvent) => {
        longPress.onClickCapture(e)
        if (!e.isPropagationStopped()) handlers.onClickCapture(e)
      }}
      onContextMenu={longPress.onContextMenu}
    >
      {panel('leading', leading, Math.max(offset, 0))}
      {panel('trailing', trailing, Math.max(-offset, 0))}
      <div data-part="track" className={s.track(dragging)} style={{ transform: `translateX(${offset}px)` }}>
        {children}
      </div>
    </div>
  )
}
