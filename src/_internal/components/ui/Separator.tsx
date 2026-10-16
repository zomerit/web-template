import * as Radix from '@radix-ui/react-separator'
import { cn } from '@internal/lib'

interface SeparatorProps {
  orientation?: 'horizontal' | 'vertical'
  className?: string
}

/** A 1px rule in the border token: full width when horizontal, the row's full height when vertical. */
export function Separator({ orientation = 'horizontal', className }: SeparatorProps) {
  return (
    <Radix.Root
      orientation={orientation}
      className={cn(
        'shrink-0 bg-border',
        orientation === 'horizontal' ? 'h-px w-full' : 'w-px self-stretch',
        className
      )}
    />
  )
}
