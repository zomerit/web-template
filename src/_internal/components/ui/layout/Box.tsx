import { cn } from '@internal/lib'
import { boxClasses } from './box-classes'
import type { BoxProps } from './types'

export function Box({
  as: As = 'div',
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
}: BoxProps) {
  return (
    <As
      className={cn(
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
