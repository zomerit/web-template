import { cn } from '@internal/lib'
import { boxClasses } from './box-classes'
import * as MAPS from './maps'
import type { SectionProps } from './types'

export function Section({
  as: As = 'section',
  size = '3',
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
}: SectionProps) {
  return (
    <As
      className={cn(
        MAPS.SECTION_PY[size],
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
