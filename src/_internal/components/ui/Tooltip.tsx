import type { ReactNode } from 'react'
import * as Radix from '@radix-ui/react-tooltip'
import { cn } from '@internal/lib'
import { useSafeAreaPadding } from './safe-area-padding'

export function TooltipProvider({ children, delayDuration = 300 }: { children: ReactNode; delayDuration?: number }) {
  return <Radix.Provider delayDuration={delayDuration}>{children}</Radix.Provider>
}

interface TooltipProps {
  children: ReactNode
  content: ReactNode
  side?: 'top' | 'right' | 'bottom' | 'left'
  sideOffset?: number
  contentClassName?: string
}

export function Tooltip({ children, content, side, sideOffset = 6, contentClassName }: TooltipProps) {
  return (
    <Radix.Root>
      <Radix.Trigger asChild>{children}</Radix.Trigger>
      <Radix.Portal>
        <Radix.Content
          side={side}
          sideOffset={sideOffset}
          collisionPadding={useSafeAreaPadding(0)}
          className={cn(
            'bg-tooltip text-tooltip-foreground text-xs px-2.5 py-1.5 rounded-md shadow-overlay select-none z-popover',
            contentClassName
          )}
        >
          {content}
          <Radix.Arrow className="fill-tooltip" />
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  )
}
