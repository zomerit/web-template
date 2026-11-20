import { cn, haptic } from '@internal/lib'
import * as Radix from '@radix-ui/react-checkbox'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentPropsWithoutRef } from 'react'
import { useId } from 'react'

const checkboxVariants = cva(
  [
    'hit-area rounded border border-input bg-surface shrink-0 outline-none transition-colors duration-fast cursor-pointer',
    'hover:border-primary focus-visible:ring-2 focus-visible:ring-ring',
    'data-[state=checked]:bg-primary data-[state=checked]:border-primary',
  ],
  {
    variants: {
      size: {
        sm: 'w-3.5 h-3.5 text-[9px]',
        md: 'w-4 h-4 text-[10px]',
        lg: 'w-5 h-5 text-xs',
      },
    },
    defaultVariants: {
      size: 'md',
    },
  }
)

export type CheckboxSize = NonNullable<VariantProps<typeof checkboxVariants>['size']>

interface CheckboxProps extends ComponentPropsWithoutRef<typeof Radix.Root>, VariantProps<typeof checkboxVariants> {
  label?: string
}

export function Checkbox({ label, size, className, id, onCheckedChange, ...props }: CheckboxProps) {
  // Without an id the label's htmlFor dangles — the checkbox gets no accessible name.
  const autoId = useId()
  const resolvedId = id ?? autoId
  return (
    <div className="flex items-center gap-2">
      <Radix.Root
        id={resolvedId}
        className={cn(checkboxVariants({ size }), className)}
        {...props}
        onCheckedChange={(checked) => {
          haptic('selection') // RFC 0135 §6.2 — a no-op outside the iOS app
          onCheckedChange?.(checked)
        }}
      >
        <Radix.Indicator aria-hidden className="flex items-center justify-center text-primary-foreground font-bold">
          ✓
        </Radix.Indicator>
      </Radix.Root>
      {label && (
        <label htmlFor={resolvedId} className="text-sm text-foreground cursor-pointer select-none">
          {label}
        </label>
      )}
    </div>
  )
}
