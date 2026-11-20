import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

/**
 * RFC 0151 §4.2 — draw only the rows near the viewport of a long list (a `Tree`, an unpaged
 * `DataTable`). Every row has the same height, measured once from the first rows drawn; the space
 * of the rows not drawn is kept by padding above and below, so the scrollbar and the scroll
 * position are those of the whole list. The list scrolls inside its nearest scrolling ancestor.
 *
 * Assistive technology still counts every row: the list sets `aria-setsize` / `aria-rowcount`
 * from `count`, and keyboard navigation calls `scrollToIndex` before it focuses a row, so the row
 * is rendered first.
 */

/** Lists longer than this are windowed. */
export const WINDOW_THRESHOLD = 200
export const WINDOW_OVERSCAN = 10

export type WindowRange = { start: number; end: number }

/**
 * The rows to draw: those that meet the viewport, plus `overscan` on each side. `viewportTop` is
 * how far the list's top has scrolled above the viewport's top (negative when the list starts
 * lower down). `end` is exclusive.
 */
export function windowRange({
  count,
  rowHeight,
  viewportTop,
  viewportHeight,
  overscan = WINDOW_OVERSCAN,
}: {
  count: number
  rowHeight: number
  viewportTop: number
  viewportHeight: number
  overscan?: number
}): WindowRange {
  if (count <= 0) return { start: 0, end: 0 }
  const height = Math.max(1, rowHeight)
  const first = Math.floor(Math.max(0, viewportTop) / height)
  const last = Math.ceil(Math.max(0, viewportTop + Math.max(0, viewportHeight)) / height)
  const start = Math.min(count, Math.max(0, first - overscan))
  const end = Math.min(count, Math.max(start, last + overscan))
  return { start, end }
}

/**
 * The scroll position that brings row `index` fully into view, or `null` when it already is.
 * Rows above the viewport align to its top; rows below align to its bottom.
 */
export function scrollTopFor({
  index,
  rowHeight,
  listOffset,
  scrollTop,
  viewportHeight,
}: {
  index: number
  rowHeight: number
  /** The list's top inside the scroll container's content. */
  listOffset: number
  scrollTop: number
  viewportHeight: number
}): number | null {
  const top = listOffset + index * rowHeight
  const bottom = top + rowHeight
  if (top < scrollTop) return top
  if (bottom > scrollTop + viewportHeight) return bottom - viewportHeight
  return null
}

function scrollParentOf(el: HTMLElement | null): HTMLElement | null {
  for (let node = el?.parentElement ?? null; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node)
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight + 1) return node
  }
  return null
}

export type UseWindowedRowsOptions = {
  count: number
  /** Off → every row is drawn, and the hook only reports the full range. */
  enabled: boolean
  /** Until the first row is measured. Default 32px. */
  estimatedRowHeight?: number
  overscan?: number
}

export function useWindowedRows<E extends HTMLElement = HTMLElement>({
  count,
  enabled,
  estimatedRowHeight = 32,
  overscan = WINDOW_OVERSCAN,
}: UseWindowedRowsOptions) {
  /** The element whose children are the rows (and the two spacers). */
  const listRef = useRef<E>(null)
  const [rowHeight, setRowHeight] = useState(estimatedRowHeight)
  const [gap, setGap] = useState(0)
  const [range, setRange] = useState<WindowRange>(() =>
    windowRange({ count, rowHeight: estimatedRowHeight, viewportTop: 0, viewportHeight: 800, overscan })
  )

  const geometry = () => {
    const list = listRef.current
    if (!list) return null
    const parent = scrollParentOf(list)
    const listTop = list.getBoundingClientRect().top
    const parentTop = parent ? parent.getBoundingClientRect().top : 0
    const viewportHeight = parent ? parent.clientHeight : window.innerHeight
    const scrollTop = parent ? parent.scrollTop : window.scrollY
    const viewportTop = parentTop - listTop
    return { parent, scrollTop, viewportTop, viewportHeight, listOffset: scrollTop - viewportTop }
  }

  const update = () => {
    const g = geometry()
    if (!g) return
    setRange((last) => {
      const next = windowRange({
        count,
        rowHeight,
        viewportTop: g.viewportTop,
        viewportHeight: g.viewportHeight,
        overscan,
      })
      return next.start === last.start && next.end === last.end ? last : next
    })
  }

  // Measure the row height once rows are drawn: a row (`data-window-row`) plus the list's gap.
  useLayoutEffect(() => {
    if (!enabled) return
    const list = listRef.current
    const row = list?.querySelector<HTMLElement>('[data-window-row]')
    if (!list || !row) return
    const gap = parseFloat(getComputedStyle(list).rowGap) || 0
    const measured = row.getBoundingClientRect().height + gap
    if (measured > gap && Math.abs(measured - rowHeight) > 0.5) setRowHeight(measured)
    if (gap !== 0) setGap((last) => (last === gap ? last : gap))
  }, [enabled, rowHeight, range.start, count])

  useEffect(() => {
    if (!enabled) return
    // The first look waits a frame, once the list has its full height and its scroll parent overflows.
    const frame = requestAnimationFrame(update)
    const parent = scrollParentOf(listRef.current)
    const target: HTMLElement | Window = parent ?? window
    target.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update)
    if (parent) observer?.observe(parent)
    return () => {
      target.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      observer?.disconnect()
      cancelAnimationFrame(frame)
    }
    // `update` reads the latest count and row height each call.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, count, rowHeight])

  /** Bring row `index` into view and draw it now, so the caller can focus it right after. */
  function scrollToIndex(index: number) {
    if (!enabled) return
    const g = geometry()
    if (!g) return
    const next = scrollTopFor({
      index,
      rowHeight,
      listOffset: g.listOffset,
      scrollTop: g.scrollTop,
      viewportHeight: g.viewportHeight,
    })
    if (next !== null) {
      if (g.parent) g.parent.scrollTop = next
      else window.scrollTo({ top: next })
    }
    const inView = index >= range.start && index < range.end
    if (inView && next === null) return
    flushSync(() =>
      setRange(() => {
        const around = windowRange({
          count,
          rowHeight,
          viewportTop: (next ?? g.scrollTop) - g.listOffset,
          viewportHeight: g.viewportHeight,
          overscan,
        })
        // Make sure the target is drawn even if the measurements above were off.
        return { start: Math.min(around.start, index), end: Math.max(around.end, index + 1) }
      })
    )
  }

  const start = enabled ? Math.min(range.start, count) : 0
  const end = enabled ? Math.min(Math.max(range.end, start), count) : count
  return {
    listRef,
    start,
    end,
    rowHeight,
    /** The list's gap between rows, counted in `rowHeight`: a row that isn't one (a heading) is `rowHeight - gap` tall. */
    gap,
    /** Space kept for the rows above the window. */
    padTop: enabled ? start * rowHeight : 0,
    /** Space kept for the rows below the window. */
    padBottom: enabled ? (count - end) * rowHeight : 0,
    scrollToIndex,
  }
}
