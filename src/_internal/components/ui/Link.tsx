import { cn } from '@internal/lib'
import { Slot } from '@radix-ui/react-slot'
import type { ComponentPropsWithoutRef } from 'react'

interface LinkProps extends ComponentPropsWithoutRef<'a'> {
  /** Render as the child element (e.g. a React Router `<Link>`) instead of an `<a>`. */
  asChild?: boolean
  /** Show the underline decoration. Defaults to `true`. */
  underline?: boolean
}

export function Link({ asChild = false, underline = true, className, ...props }: LinkProps) {
  const Comp = asChild ? Slot : 'a'
  return (
    <Comp
      className={cn(
        underline && 'underline',
        'transition-colors',
        'text-[#006ce0] hover:text-[#0057b3]',
        'dark:text-[#4d9bff] dark:hover:text-[#80b8ff]',
        'focus-visible:ring-2 focus-visible:ring-ring rounded-sm outline-none',
        className
      )}
      {...props}
    />
  )
}
