import { cn } from '@internal/lib'
import { boxClasses } from './box-classes'
import * as MAPS from './maps'
import type { ContainerProps } from './types'

export function Container({
  as: As = 'div',
  size = '3',
  align = 'center',
  p,
  px,
  py,
  pt,
  pr,
  pb,
  pl,
  m,
  mx,
  my,
  mt,
  mr,
  mb,
  ml,
  display,
  width,
  height,
  radius,
  grow,
  shrink,
  className,
  children,
  ...rest
}: ContainerProps) {
  return (
    <As
      className={cn(
        'w-full',
        MAPS.CONTAINER_MAX_W[size],
        MAPS.CONTAINER_ALIGN[align],
        boxClasses({
          p,
          px,
          py,
          pt,
          pr,
          pb,
          pl,
          m,
          mx,
          my,
          mt,
          mr,
          mb,
          ml,
          display,
          width,
          height,
          radius,
          grow,
          shrink,
        }),
        className
      )}
      {...rest}
    >
      {children}
    </As>
  )
}
