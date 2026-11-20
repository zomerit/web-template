import { cn } from '@internal/lib'
import * as MAPS from './maps'
import { resolveBooleanResponsive, resolveResponsive } from './resolve'
import type { BoxProps } from './types'

type BoxOnlyProps = Pick<
  BoxProps,
  | 'p'
  | 'px'
  | 'py'
  | 'pt'
  | 'pr'
  | 'pb'
  | 'pl'
  | 'ps'
  | 'pe'
  | 'm'
  | 'mx'
  | 'my'
  | 'mt'
  | 'mr'
  | 'mb'
  | 'ml'
  | 'ms'
  | 'me'
  | 'display'
  | 'width'
  | 'height'
  | 'radius'
  | 'grow'
  | 'shrink'
>

/** Resolves the `Box`-owned props (padding/margin/display/size/radius/grow/shrink) shared by every layout primitive. */
export function boxClasses(props: BoxOnlyProps): string {
  return cn(
    resolveResponsive(props.p, MAPS.P),
    resolveResponsive(props.px, MAPS.PX),
    resolveResponsive(props.py, MAPS.PY),
    resolveResponsive(props.pt, MAPS.PT),
    resolveResponsive(props.pr, MAPS.PR),
    resolveResponsive(props.pb, MAPS.PB),
    resolveResponsive(props.pl, MAPS.PL),
    resolveResponsive(props.ps, MAPS.PS),
    resolveResponsive(props.pe, MAPS.PE),
    resolveResponsive(props.m, MAPS.M),
    resolveResponsive(props.mx, MAPS.MX),
    resolveResponsive(props.my, MAPS.MY),
    resolveResponsive(props.mt, MAPS.MT),
    resolveResponsive(props.mr, MAPS.MR),
    resolveResponsive(props.mb, MAPS.MB),
    resolveResponsive(props.ml, MAPS.ML),
    resolveResponsive(props.ms, MAPS.MS),
    resolveResponsive(props.me, MAPS.ME),
    resolveResponsive(props.display, MAPS.DISPLAY),
    resolveResponsive(props.width, MAPS.WIDTH),
    resolveResponsive(props.height, MAPS.HEIGHT),
    props.radius && MAPS.RADIUS[props.radius],
    resolveBooleanResponsive(props.grow, true, MAPS.GROW_TRUE),
    resolveBooleanResponsive(props.shrink, false, MAPS.SHRINK_FALSE)
  )
}
