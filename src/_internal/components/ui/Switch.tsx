import type { ComponentPropsWithoutRef } from 'react'
import * as Radix from '@radix-ui/react-switch'
import { cn } from '@internal/lib'

interface SwitchProps extends ComponentPropsWithoutRef<typeof Radix.Root> {
  label?: string
}

export function Switch({ label, className, id, ...props }: SwitchProps) {
  return (
    <div className="flex items-center gap-2">
      <Radix.Root
        id={id}
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent outline-none transition-colors duration-200',
          'bg-border-strong data-[state=checked]:bg-primary',
          'focus-visible:ring-2 focus-visible:ring-ring',
          className
        )}
        {...props}
      >
        <Radix.Thumb className="block h-4 w-4 rounded-full bg-inverted-foreground shadow-sm transition-transform duration-200 data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0" />
      </Radix.Root>
      {label && (
        <label htmlFor={id} className="text-sm text-foreground cursor-pointer select-none">
          {label}
        </label>
      )}
    </div>
  )
}
