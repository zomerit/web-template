const SCROLLING = new Set(['auto', 'scroll', 'overlay'])

/**
 * The nearest ancestor that scrolls vertically — `Main`'s or the Aside's ScrollArea viewport in
 * this shell (Radix sets `overflow-y: scroll` inline) — or `null` for the document.
 */
export function getScrollParent(el: HTMLElement): HTMLElement | null {
  let node = el.parentElement
  while (node && node !== document.body && node !== document.documentElement) {
    if (SCROLLING.has(getComputedStyle(node).overflowY)) return node
    node = node.parentElement
  }
  return null
}
