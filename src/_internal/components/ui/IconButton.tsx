import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentPropsWithoutRef } from 'react'
import { cn } from '../../lib'
import { Button } from './Button'
import type { IconProps } from './Icon'
import { Icon } from './Icon'
import type { AppIcon } from './icons'

const iconButtonVariants = cva(
  [
    'flex items-center justify-center rounded-md cursor-pointer transition-colors outline-none',
    'focus-visible:ring-2 focus-visible:ring-ring',
    'disabled:opacity-50 disabled:pointer-events-none',
  ],
  {
    variants: {
      variant: {
        ghost: 'text-subtle-foreground hover:text-foreground hover:bg-muted',
        /**
         * A filled disc in the theme accent, for the one action a surface exists to invite —
         * "add a topic", "new contact". The ink is `primary-foreground`, never `text-primary`:
         * that is the accent on top of itself, invisible in both modes.
         */
        solid: 'rounded-full bg-primary text-primary-foreground hover:bg-primary-hover',
      },
      size: {
        sm: 'w-7 h-7',
        md: 'w-8 h-8',
        lg: 'w-9 h-9',
        /** Touch: the 40px minimum a thumb needs. */
        touch: 'w-10 h-10',
      },
    },
    defaultVariants: {
      variant: 'ghost',
      size: 'md',
    },
  }
)

interface IconButtonProps extends ComponentPropsWithoutRef<'button'>, VariantProps<typeof iconButtonVariants> {
  icon: AppIcon
  iconSize?: IconProps['size']
}

export function IconButton({ icon, iconSize = 'md', size, variant, className, ...props }: IconButtonProps) {
  return (
    <Button
      variant="unstyled"
      size="unstyled"
      className={cn(iconButtonVariants({ variant, size }), className)}
      {...props}
    >
      <Icon icon={icon} size={iconSize} />
    </Button>
  )
}
