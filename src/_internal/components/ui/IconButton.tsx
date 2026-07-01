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
        ghost: 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800',
      },
      size: {
        sm: 'w-7 h-7',
        md: 'w-8 h-8',
        lg: 'w-9 h-9',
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
