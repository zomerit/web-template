import { cn } from '@internal/lib'
import { alignClass, colorClass, roleClass, weightClass } from './class-maps'
import type { TextProps } from './types'

export function Text({
  as: As = 'span',
  role = 'body',
  weight,
  color = 'default',
  align,
  truncate,
  className,
  children,
  ...rest
}: TextProps) {
  return (
    <As
      className={cn(
        role ? roleClass[role] : cn(weightClass[weight ?? 'normal']),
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
