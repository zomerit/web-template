import { useRef } from 'react'
import type { MouseEvent, PointerEvent, ReactNode } from 'react'
import { cn, useDirection } from '@internal/lib'
import type { LongPressHandlers } from '@internal/lib'
import { Icon } from '../Icon'
import type { ItemAction } from './ItemActions'
import { SWIPE_BUTTON_WIDTH, SWIPE_GAP, useSwipe } from './use-swipe'

const s = {
  // `pan-y`: the browser keeps vertical scrolling and leaves horizontal movement to the swipe.
  root: 'relative overflow-hidden [touch-action:pan-y]',
  track: (dragging: boolean) => cn('relative', !dragging && 'transition-transform duration-base ease-out'),
  // The buttons stand apart from the row and each other, as iOS's Notification Center does it:
  // separate bordered boxes with a gap, stretching as the row slides.
  panel: (dragging: boolean) =>
    cn(
      'absolute inset-y-0 end-0 flex gap-2 overflow-hidden ps-2',
      !dragging && 'transition-[width,opacity] duration-base ease-out'
    ),
  button: cn(
    'tap-target flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-xs font-medium outline-none',
    'rounded-lg border border-border-strong bg-surface-raised text-foreground active:bg-muted',
    'focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50'
  ),
  label: 'max-w-full truncate',
}

interface SwipeRowProps {
  actions: ItemAction[]
  /** The row's touch-and-hold handlers, run alongside the swipe's own. */
  longPress: LongPressHandlers
  /** Paint the row as pressed — see `ItemActions`. */
  held?: boolean
  className?: string
  children: ReactNode
}

/** `ItemActions` on a touch screen when some actions take `swipe`: the row slides toward its start over them. */
export function SwipeRow({ actions, longPress, held, className, children }: SwipeRowProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const width = actions.length * (SWIPE_BUTTON_WIDTH + SWIPE_GAP)
  const direction = useDirection()
  const { offset, dragging, close, handlers } = useSwipe(rootRef, width, direction)
  const revealed = -offset

  return (
    <div
      ref={rootRef}
      data-component="ItemActions"
      data-part="swipe-row"
      data-held={held || undefined}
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
      <div
        data-part="swipe-actions"
        className={s.panel(dragging)}
        // Faded in with the reveal, so a sliver of border doesn't flicker at the row's edge.
        style={{ width: revealed, opacity: Math.min(revealed / width, 1) }}
        // Out of reach until revealed — the ⋯ and touch-and-hold carry the same actions.
        inert={revealed === 0}
      >
        {actions.map((a) => (
          <button
            key={a.id}
            type="button"
            disabled={a.disabled}
            className={s.button}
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
      <div
        data-part="track"
        className={s.track(dragging)}
        style={{ transform: `translateX(${direction === 'rtl' ? -offset : offset}px)` }}
      >
        {children}
      </div>
    </div>
  )
}
