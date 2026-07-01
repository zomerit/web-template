import { useEffect, useState } from 'react'

export type SizeClass = 'compact' | 'regular'

export type LayoutClass = {
  widthClass: SizeClass // compact < 768px ≤ regular
  heightClass: SizeClass // compact < 600px ≤ regular
  pointer: 'coarse' | 'fine'
  hover: boolean
}

const WIDTH_QUERY = '(min-width: 768px)' // Tailwind md
const HEIGHT_QUERY = '(min-height: 600px)'
const POINTER_QUERY = '(pointer: fine)'
const HOVER_QUERY = '(hover: hover)'

function read(): LayoutClass {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return { widthClass: 'regular', heightClass: 'regular', pointer: 'fine', hover: true }
  }
  return {
    widthClass: window.matchMedia(WIDTH_QUERY).matches ? 'regular' : 'compact',
    heightClass: window.matchMedia(HEIGHT_QUERY).matches ? 'regular' : 'compact',
    pointer: window.matchMedia(POINTER_QUERY).matches ? 'fine' : 'coarse',
    hover: window.matchMedia(HOVER_QUERY).matches,
  }
}

export function useLayoutClass(): LayoutClass {
  const [value, setValue] = useState<LayoutClass>(read)
  useEffect(() => {
    const queries = [WIDTH_QUERY, HEIGHT_QUERY, POINTER_QUERY, HOVER_QUERY].map((q) => window.matchMedia(q))
    const onChange = () => setValue(read())
    onChange()
    queries.forEach((mql) => mql.addEventListener('change', onChange))
    return () => queries.forEach((mql) => mql.removeEventListener('change', onChange))
  }, [])
  return value
}

/** @deprecated Use `useLayoutClass().widthClass === 'compact'`. Kept for migration. */
export function useIsMobile(): boolean {
  return useLayoutClass().widthClass === 'compact'
}
