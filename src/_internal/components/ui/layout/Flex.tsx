import { cn } from '@internal/lib'
import { boxClasses } from './box-classes'
import * as MAPS from './maps'
import { resolveResponsive } from './resolve'
import type { FlexProps } from './types'

export function Flex({
  as: As = 'div',
  direction,
  align,
  justify,
  wrap,
  gap,
  gapX,
  gapY,
  p,
  px,
  py,
  pt,
  pr,
  pb,
  pl,
  ps,
  pe,
  m,
  mx,
  my,
  mt,
  mr,
  mb,
  ml,
  ms,
  me,
  display,
  width,
  height,
  radius,
  grow,
  shrink,
  className,
  children,
  ...rest
}: FlexProps) {
  return (
    <As
      className={cn(
        'flex',
        resolveResponsive(direction, MAPS.DIRECTION),
        resolveResponsive(align, MAPS.ALIGN_FLEX),
        resolveResponsive(justify, MAPS.JUSTIFY),
        resolveResponsive(wrap, MAPS.WRAP_FLEX),
        resolveResponsive(gap, MAPS.GAP),
        resolveResponsive(gapX, MAPS.GAP_X),
        resolveResponsive(gapY, MAPS.GAP_Y),
        boxClasses({
          p,
          px,
          py,
          pt,
          pr,
          pb,
          pl,
          ps,
          pe,
          m,
          mx,
          my,
          mt,
          mr,
          mb,
          ml,
          ms,
          me,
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
