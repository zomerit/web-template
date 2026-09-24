import type { Responsive } from '../layout/types'

export type Breakpoint = 'initial' | 'sm' | 'md' | 'lg' | 'xl'

const ORDER: Breakpoint[] = ['initial', 'sm', 'md', 'lg', 'xl']

type BreakpointMap<T> = Partial<Record<Breakpoint, T>>

/**
 * A breakpoint object is a plain object without `$$typeof` — `memo()`/`forwardRef()` components
 * are objects too, and must be read as a value, not a map.
 */
function isBreakpointMap<T>(value: Responsive<T>): value is BreakpointMap<T> {
  return typeof value === 'object' && value !== null && !('$$typeof' in value)
}

/** Mobile-first: the value of the widest key at or below `bp`; below the first defined key, the first defined value. */
export function resolveView<T>(value: Responsive<T>, bp: Breakpoint): T {
  if (!isBreakpointMap(value)) return value as T
  let out: T | undefined
  let first: T | undefined
  const limit = ORDER.indexOf(bp)
  ORDER.forEach((key, index) => {
    const v = value[key]
    if (v === undefined) return
    if (first === undefined) first = v
    if (index <= limit) out = v
  })
  return (out ?? first) as T
}
