import type { ComponentPropsWithoutRef } from 'react'
import { useId } from 'react'
import * as Radix from '@radix-ui/react-switch'
import { cn, haptic } from '@internal/lib'

interface SwitchProps extends ComponentPropsWithoutRef<typeof Radix.Root> {
  label?: string
}

export function Switch({ label, className, id, onCheckedChange, ...props }: SwitchProps) {
  // Without an id the label's htmlFor dangles — the switch gets no accessible name.
  const autoId = useId()
  const resolvedId = id ?? autoId
  return (
    <div className="flex items-center gap-2">
      <Radix.Root
        id={resolvedId}
        className={cn(
          'hit-area relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent outline-none transition-colors duration-base',
          // The off track is all that shows where the switch is, so it takes the 3:1 input
          // colour (WCAG 1.4.11); the thumb takes the ink that reads on each track.
          'bg-input data-[state=checked]:bg-primary',
          'focus-visible:ring-2 focus-visible:ring-ring',
          className
        )}
        {...props}
        onCheckedChange={(checked) => {
          haptic('selection') // RFC 0135 §6.2 — a no-op outside the iOS app
          onCheckedChange?.(checked)
        }}
      >
        <Radix.Thumb className="block h-4 w-4 rounded-full bg-white data-[state=checked]:bg-primary-foreground shadow-raised transition-transform duration-base data-[state=checked]:translate-x-4 rtl:data-[state=checked]:-translate-x-4 data-[state=unchecked]:translate-x-0" />
      </Radix.Root>
      {label && (
        <label htmlFor={resolvedId} className="text-sm text-foreground cursor-pointer select-none">
          {label}
        </label>
      )}
    </div>
  )
}
