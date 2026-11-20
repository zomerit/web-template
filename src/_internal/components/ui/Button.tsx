import { cn } from '@internal/lib'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentPropsWithoutRef } from 'react'
import { Icon } from './Icon'
import type { AppIcon } from './icons'

const buttonVariants = cva(
  'inline-flex text-nowrap items-center no-wrap justify-center gap-2 rounded-lg font-medium transition-colors duration-fast cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 disabled:pointer-events-none',
  {
    variants: {
      variant: {
        solid: 'bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-active',
        outline: 'border border-input text-foreground hover:bg-muted',
        ghost: 'text-foreground hover:bg-muted',
        destructive:
          'bg-destructive text-destructive-foreground hover:bg-destructive-hover active:bg-destructive-active',
        unstyled: '',
      },
      size: {
        // 44px under a finger (WCAG 2.5.5); a mouse keeps the dense sizes.
        sm: 'h-8 px-3 text-xs pointer-coarse:min-h-11',
        md: 'h-9 px-4 text-sm pointer-coarse:min-h-11',
        lg: 'h-10 px-5 text-sm pointer-coarse:min-h-11',
        unstyled: '',
      },
    },
  }
)

type ButtonProps = ComponentPropsWithoutRef<'button'> &
  VariantProps<typeof buttonVariants> & {
    /**
     * Opt out of the kit's variant/size styling entirely — the button renders with
     * only the base layout classes plus whatever `className` you pass. Shorthand for
     * `variant="unstyled" size="unstyled"`; an explicit `variant`/`size` still wins.
     */
    unstyled?: boolean
    startIcon?: AppIcon
    endIcon?: AppIcon
    leftIcon?: AppIcon
    rightIcon?: AppIcon
  }

export function Button({
  variant,
  size,
  unstyled,
  startIcon,
  endIcon,
  leftIcon,
  rightIcon,
  className,
  children,
  ...props
}: ButtonProps) {
  const StartIcon = startIcon ?? leftIcon
  const EndIcon = endIcon ?? rightIcon
  // Default depends on the `unstyled` escape hatch, so it can't live in cva's
  // `defaultVariants` — resolve it here before handing off to cva. Passing a
  // `className` alone never strips the styling: say `unstyled` when you mean it.
  const effectiveVariant = variant ?? (unstyled ? 'unstyled' : 'solid')
  const effectiveSize = size ?? (unstyled ? 'unstyled' : 'md')

  return (
    <button className={cn(buttonVariants({ variant: effectiveVariant, size: effectiveSize }), className)} {...props}>
      {StartIcon && <Icon icon={StartIcon} size="sm" />}
      {children}
      {EndIcon && <Icon icon={EndIcon} size="sm" />}
    </button>
  )
}
