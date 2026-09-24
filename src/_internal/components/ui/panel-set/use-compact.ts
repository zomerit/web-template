import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'

/**
 * Whether the element is narrower than `below`: measured before paint, re-decided on resize and
 * whenever `below` or `fallback` changes. `null` until first measured. A width of 0 (display:none
 * ancestor, jsdom) answers `fallback`, the viewport's compact class. State changes only when the
 * answer flips, so a window drag does not re-render the panels every frame.
 */
export function useCompact(ref: RefObject<HTMLElement | null>, below: number, fallback: boolean): boolean | null {
  const [compact, setCompact] = useState<boolean | null>(null)
  const widthRef = useRef<number | null>(null)

  const decide = useEffectEvent(() => {
    const width = widthRef.current
    setCompact(width === null ? null : width === 0 ? fallback : width < below)
  })

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    widthRef.current = el.getBoundingClientRect().width
    decide()
    const observer = new ResizeObserver(([entry]) => {
      widthRef.current = entry.contentRect.width
      decide()
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])

  useLayoutEffect(() => {
    decide()
  }, [below, fallback])

  return compact
}
