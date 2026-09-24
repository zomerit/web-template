import { useSyncExternalStore } from 'react'
import { BREAKPOINT_PX } from './constants'
import type { Breakpoint } from './resolve-view'

const QUERIES: Array<[Breakpoint, string]> = (['xl', 'lg', 'md', 'sm'] as const).map((key) => [
  key,
  `(min-width: ${BREAKPOINT_PX[key]}px)`,
])

function read(): Breakpoint {
  if (typeof window === 'undefined' || !window.matchMedia) return 'initial'
  return QUERIES.find(([, query]) => window.matchMedia(query).matches)?.[0] ?? 'initial'
}

function subscribe(onChange: () => void) {
  const lists = QUERIES.map(([, query]) => window.matchMedia(query))
  lists.forEach((mql) => mql.addEventListener('change', onChange))
  return () => lists.forEach((mql) => mql.removeEventListener('change', onChange))
}

/** The widest of the kit's viewport breakpoints that currently matches, or `initial`. */
export function useBreakpoint(): Breakpoint {
  return useSyncExternalStore(subscribe, read, () => 'initial')
}
