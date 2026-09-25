import { cn } from '@internal/lib'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentPropsWithoutRef, ReactNode } from 'react'

// The same ring the boot loader draws (`styles/loader.css`, before React mounts), so a wait
// that starts at boot and carries on inside a page reads as one wait, not two different ones:
// a two-sided arc in the primary, and — from `lg` up, where there is room for it — a lighter
// inner arc turning the other way. `xl` is the boot loader's own size, for a whole-page wait.
const spinnerVariants = cva(
  [
    'relative inline-block rounded-full border-transparent border-t-primary border-r-primary shrink-0',
    'motion-safe:animate-[loader-spin_0.7s_linear_infinite] motion-reduce:opacity-60',
  ],
  {
    variants: {
      size: {
        sm: 'w-3.5 h-3.5 border-2',
        md: 'w-5 h-5 border-2',
        lg: 'w-7 h-7 border-[3px]',
        xl: 'w-11 h-11 border-[3px]',
      },
    },
    compoundVariants: [
      {
        size: ['lg', 'xl'],
        className: [
          'after:absolute after:rounded-full after:border-[3px] after:border-transparent after:border-b-primary/45',
          'motion-safe:after:animate-[loader-spin_1.2s_linear_infinite_reverse]',
        ],
      },
      { size: 'lg', className: 'after:inset-0.5' },
      { size: 'xl', className: 'after:inset-1' },
    ],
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
