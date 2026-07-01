import { cn } from '@internal/lib'
import { alignClass, colorClass, roleClass, weightClass } from './class-maps'
import type { HeadingProps } from './types'

export function Heading({
  as: As = 'h2',
  role = 'heading',
  weight,
  color = 'default',
  align,
  truncate,
  className,
  children,
  ...rest
}: HeadingProps) {
  return (
    <As
      className={cn(
        role ? roleClass[role] : cn(weightClass[weight ?? 'semibold']),
        // explicit weight overrides the role's baked weight:
        role && weight ? weightClass[weight] : undefined,
        colorClass[color],
        align && alignClass[align],
        truncate && 'truncate',
        className
      )}
      {...rest}
    >
      {children}
    </As>
  )
}
