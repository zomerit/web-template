import type { ComponentPropsWithoutRef } from 'react'
import * as Radix from '@radix-ui/react-slider'
import { cn } from '@internal/lib'

export function Slider({ className, ...props }: ComponentPropsWithoutRef<typeof Radix.Root>) {
  return (
    <Radix.Root className={cn('relative flex w-full touch-none select-none items-center', className)} {...props}>
      <Radix.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-input">
        <Radix.Range className="absolute h-full bg-primary" />
      </Radix.Track>
      <Radix.Thumb className="hit-area block h-4 w-4 rounded-full border-2 border-primary bg-surface shadow-raised outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring cursor-pointer" />
    </Radix.Root>
  )
}
