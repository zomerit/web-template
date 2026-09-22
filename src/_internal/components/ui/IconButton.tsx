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
        ghost: 'text-muted-foreground hover:text-foreground hover:bg-muted',
        /**
         * A filled disc in the theme accent, for the one action a surface exists to invite —
         * "add a topic", "new contact". The ink is `primary-foreground`, never `text-primary`:
         * that is the accent on top of itself, invisible in both modes.
         */
        solid: 'rounded-full bg-primary text-primary-foreground hover:bg-primary-hover',
      },
      size: {
        // Every size is 44×44 under a finger (WCAG 2.5.5); a mouse keeps the dense sizes.
        sm: 'w-7 h-7 pointer-coarse:min-w-11 pointer-coarse:min-h-11',
        md: 'w-8 h-8 pointer-coarse:min-w-11 pointer-coarse:min-h-11',
        lg: 'w-9 h-9 pointer-coarse:min-w-11 pointer-coarse:min-h-11',
        /** Touch: the 44px target a thumb needs (WCAG 2.5.5), whatever the pointer. */
        touch: 'w-11 h-11',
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
