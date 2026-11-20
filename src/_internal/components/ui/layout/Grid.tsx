import { cn } from '@internal/lib'
import { boxClasses } from './box-classes'
import * as MAPS from './maps'
import { resolveResponsive } from './resolve'
import type { GridProps } from './types'

export function Grid({
  as: As = 'div',
  columns,
  rows,
  flow,
  align,
  justify,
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
}: GridProps) {
  return (
    <As
      className={cn(
        'grid',
        resolveResponsive(columns, MAPS.GRID_COLUMNS),
        resolveResponsive(rows, MAPS.GRID_ROWS),
        resolveResponsive(flow, MAPS.GRID_FLOW),
        resolveResponsive(align, MAPS.GRID_ALIGN),
        resolveResponsive(justify, MAPS.JUSTIFY),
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
