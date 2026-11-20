import { cn } from '@internal/lib'
import * as Radix from '@radix-ui/react-progress'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentPropsWithoutRef } from 'react'

const trackVariants = cva('relative w-full overflow-hidden rounded-full bg-muted', {
  variants: {
    size: {
      sm: 'h-1',
      md: 'h-1.5',
      lg: 'h-2.5',
    },
  },
  defaultVariants: {
    size: 'md',
  },
})

const indicatorVariants = cva('h-full rounded-full', {
  variants: {
    color: {
      primary: 'bg-primary',
      success: 'bg-success',
      warning: 'bg-warning',
      destructive: 'bg-destructive',
    },
    indeterminate: {
      true: 'w-full motion-safe:animate-pulse motion-reduce:opacity-60',
      false: 'transition-transform duration-slow',
    },
  },
  defaultVariants: {
    color: 'primary',
  },
})

export type ProgressColor = NonNullable<VariantProps<typeof indicatorVariants>['color']>
export type ProgressSize = NonNullable<VariantProps<typeof trackVariants>['size']>

interface ProgressProps
  extends Omit<ComponentPropsWithoutRef<typeof Radix.Root>, 'value'>, VariantProps<typeof trackVariants> {
  value?: number
  color?: ProgressColor
}

export function Progress({ value, color, size, className, ...props }: ProgressProps) {
  const indeterminate = value === undefined
  return (
    <Radix.Root value={indeterminate ? null : value} className={cn(trackVariants({ size }), className)} {...props}>
      <Radix.Indicator
        className={indicatorVariants({ color, indeterminate })}
        style={indeterminate ? undefined : { transform: `translateX(-${100 - (value ?? 0)}%)` }}
      />
    </Radix.Root>
  )
}
