import { useSyncExternalStore } from 'react'

type Insets = Record<'top' | 'right' | 'bottom' | 'left', number>
type CollisionPadding = number | Partial<Insets>

const NONE: Insets = { top: 0, right: 0, bottom: 0, left: 0 }

// `--safe-top` and `--safe-bottom` are the app's own variables (src/styles/index.css). An app that
// doesn't set them gets the device's insets.
const TOP = 'var(--safe-top, env(safe-area-inset-top, 0px))'
const BOTTOM = 'var(--safe-bottom, env(safe-area-inset-bottom, 0px))'
const LEFT = 'env(safe-area-inset-left, 0px)'
const RIGHT = 'env(safe-area-inset-right, 0px)'

// CSS only gives the insets to an element, so an invisible one has them as its padding. Its width
// and height count right and bottom a second time: turning a phone upside down swaps two opposite
// insets, which would otherwise leave the size, all a ResizeObserver sees, as it was.
const PROBE_STYLE = [
  'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;box-sizing:content-box',
  `padding:${TOP} ${RIGHT} ${BOTTOM} ${LEFT}`,
  `width:${RIGHT}`,
  `height:${BOTTOM}`,
].join(';')

let insets = NONE
let stopWatching: (() => void) | undefined
const listeners = new Set<() => void>()

function watch(): () => void {
  const probe = document.createElement('div')
  probe.setAttribute('aria-hidden', 'true')
  probe.setAttribute('data-safe-area-probe', '')
  probe.style.cssText = PROBE_STYLE
  document.body.appendChild(probe)

  const measure = () => {
    const style = getComputedStyle(probe)
    const next: Insets = {
      top: parseFloat(style.paddingTop) || 0,
      right: parseFloat(style.paddingRight) || 0,
      bottom: parseFloat(style.paddingBottom) || 0,
      left: parseFloat(style.paddingLeft) || 0,
    }
    if (
      next.top === insets.top &&
      next.right === insets.right &&
      next.bottom === insets.bottom &&
      next.left === insets.left
    )
      return
    insets = next
    listeners.forEach((listener) => listener())
  }
  measure()
  const observer = new ResizeObserver(measure)
  observer.observe(probe, { box: 'border-box' })
  return () => {
    observer.disconnect()
    probe.remove()
  }
}

/** One probe for every menu on the page, there while at least one is mounted. */
function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  stopWatching ??= watch()
  return () => {
    listeners.delete(listener)
    if (listeners.size > 0) return
    stopWatching?.()
    stopWatching = undefined
  }
}

/**
 * The `collisionPadding` to give Radix, so a floating panel keeps `padding` from the safe area
 * instead of from the edge of the screen: in an app that fills the screen (our iPhone app, an
 * installed web app) the clock and the home indicator lie over the page. Radix also takes the
 * panel's available height from it. Where nothing lies over the page the insets are 0.
 */
export function useSafeAreaPadding(padding: CollisionPadding): Insets {
  const safe = useSyncExternalStore(
    subscribe,
    () => insets,
    () => NONE
  )
  const own = typeof padding === 'number' ? { top: padding, right: padding, bottom: padding, left: padding } : padding
  return {
    top: safe.top + (own.top ?? 0),
    right: safe.right + (own.right ?? 0),
    bottom: safe.bottom + (own.bottom ?? 0),
    left: safe.left + (own.left ?? 0),
  }
}
