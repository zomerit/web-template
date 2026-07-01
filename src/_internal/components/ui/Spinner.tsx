import { cn } from '@internal/lib'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentPropsWithoutRef, ReactNode } from 'react'

const spinnerVariants = cva(
  [
    'inline-block rounded-full border-border border-t-primary shrink-0',
    'motion-safe:animate-[loader-spin_0.7s_linear_infinite] motion-reduce:opacity-60',
  ],
  {
    variants: {
      size: {
        sm: 'w-3.5 h-3.5 border-2',
        md: 'w-5 h-5 border-2',
        lg: 'w-7 h-7 border-[3px]',
      },
    },
    defaultVariants: {
      size: 'md',
    },
  }
)

export type SpinnerSize = NonNullable<VariantProps<typeof spinnerVariants>['size']>

interface SpinnerProps
  extends Omit<ComponentPropsWithoutRef<'span'>, 'children'>, VariantProps<typeof spinnerVariants> {
  loading?: boolean
  children?: ReactNode
}

export function Spinner({ size, loading = true, className, children, ...props }: SpinnerProps) {
  const dot = (
    <span role="status" aria-label="Loading" className={cn(spinnerVariants({ size }), className)} {...props} />
  )

  if (!children) return loading ? dot : null
  if (!loading) return <>{children}</>

  return (
    <span className="relative inline-flex">
      <span className="invisible">{children}</span>
      <span className="absolute inset-0 flex items-center justify-center">{dot}</span>
    </span>
  )
}
