import { useLayoutEffect, useState } from 'react'
import type { RefObject } from 'react'

function isPainted(color: string): boolean {
  return color !== 'transparent' && !/^rgba\(.*,\s*0\)$/.test(color) && !/\/\s*0\)$/.test(color)
}

function readBackdrop(el: HTMLElement): string | undefined {
  let node = el.parentElement
  while (node) {
    const color = getComputedStyle(node).backgroundColor
    if (isPainted(color)) return color
    node = node.parentElement
  }
  return undefined
}

/**
 * The background of the nearest painted ancestor, for a sticky bar that must hide what scrolls
 * under it without drawing a band of the wrong colour — the page's background in `Main`, the
 * card's inside a `Card`, the sheet's in an Aside. Re-read when the theme class on `<html>`
 * changes (dark mode, high contrast).
 */
export function useBackdropColor(ref: RefObject<HTMLElement | null>): string | undefined {
  const [color, setColor] = useState<string | undefined>(undefined)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => setColor(readBackdrop(el))
    read()
    const observer = new MutationObserver(read)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-contrast'] })
    return () => observer.disconnect()
  }, [ref])
  return color
}
