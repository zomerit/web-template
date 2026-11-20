import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentPropsWithoutRef } from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cn } from '@internal/lib'

const cardVariants = cva('', {
  variants: {
    size: {
      '1': 'p-3 rounded-md',
      '2': 'p-4 rounded-lg',
      '3': 'p-6 rounded-xl',
    },
    variant: {
      surface: 'bg-surface border border-border',
      ghost: 'bg-transparent',
      classic: 'bg-surface-raised border border-border shadow-raised',
    },
    interactive: {
      true: 'hover:border-border-strong focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer',
    },
  },
  defaultVariants: {
    size: '2',
    variant: 'surface',
  },
})

export type CardSize = NonNullable<VariantProps<typeof cardVariants>['size']>
export type CardVariant = NonNullable<VariantProps<typeof cardVariants>['variant']>

interface CardProps extends ComponentPropsWithoutRef<'div'>, VariantProps<typeof cardVariants> {
  asChild?: boolean
}

export function Card({ size, variant, interactive, asChild = false, className, ...props }: CardProps) {
  const Comp = asChild ? Slot : 'div'
  return (
    <Comp data-component="Card" className={cn(cardVariants({ size, variant, interactive }), className)} {...props} />
  )
}
