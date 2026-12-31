import type { TourAnchor } from './tour-types'

// RFC 0126 §7.4 — an anchor counts as found when one element carrying it is on screen. The same
// anchor is often in the DOM twice (a nav item in the rail and in the compact bar, one hidden by
// CSS), so the first *shown* one wins.

const POLL_MS = 250
const STILL_FRAMES = 3
/** A smooth scroll can take a frame or two to start; stillness before this is not proof it's done. */
const REVEAL_SETTLE_MS = 150
const REVEAL_CAP_MS = 1200

const HIDDEN = '[hidden],[inert],[aria-hidden="true"]'
/** Without what only an open modal hides: its library marks that with `data-aria-hidden`. */
const HIDDEN_BY_THE_PAGE = '[hidden],[inert],[aria-hidden="true"]:not([data-aria-hidden])'

type VisibilityCheck = (opts: { checkOpacity: boolean; checkVisibilityCSS: boolean }) => boolean

/** Connected, a non-empty box, and not hidden by display, visibility, `hidden`, `inert` or `aria-hidden`. */
export function isShown(el: Element, hidden = HIDDEN): boolean {
  if (!el.isConnected) return false
  if (el.closest(hidden)) return false
  const rect = el.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return false

  const check = (el as Element & { checkVisibility?: VisibilityCheck }).checkVisibility
  if (typeof check === 'function') return check.call(el, { checkOpacity: false, checkVisibilityCSS: true })

  for (let node: Element | null = el; node; node = node.parentElement) {
    const style = getComputedStyle(node)
    if (style.display === 'none') return false
    if (node === el && (style.visibility === 'hidden' || style.visibility === 'collapse')) return false
  }
  return true
}

function selectorFor(anchor: TourAnchor): string {
  const escaped = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(anchor) : anchor.replace(/["\\]/g, '\\$&')
  return `[data-tour="${escaped}"]`
}

/** The first shown element carrying `data-tour="<anchor>"`. */
export function queryAnchor(anchor: TourAnchor, root: ParentNode = document): Element | null {
  return Array.from(root.querySelectorAll(selectorFor(anchor))).find((el) => isShown(el)) ?? null
}

/** Whether the anchor is on the page an open modal covers, so that closing the modal shows it. */
export function isBehindModal(anchor: TourAnchor): boolean {
  return Array.from(document.querySelectorAll(selectorFor(anchor))).some((el) => isShown(el, HIDDEN_BY_THE_PAGE))
}

/** Resolves with the anchor's element as soon as it is shown, or `null` on timeout or abort. */
export function waitForAnchor(
  anchor: TourAnchor,
  opts: { timeoutMs: number; signal: AbortSignal }
): Promise<Element | null> {
  const found = queryAnchor(anchor)
  if (found || opts.signal.aborted) return Promise.resolve(found)

  return new Promise((resolve) => {
    let done = false
    const finish = (el: Element | null) => {
      if (done) return
      done = true
      observer.disconnect()
      clearInterval(poll)
      clearTimeout(timer)
      opts.signal.removeEventListener('abort', onAbort)
      resolve(el)
    }
    const check = () => {
      const el = queryAnchor(anchor)
      if (el) finish(el)
    }
    const onAbort = () => finish(null)

    const observer = new MutationObserver(check)
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'hidden', 'aria-hidden', 'data-state', 'data-tour'],
    })
    // A CSS-only change (a media query, a transition ending) mutates nothing: poll as well.
    const poll = setInterval(check, POLL_MS)
    const timer = setTimeout(() => finish(null), opts.timeoutMs)
    opts.signal.addEventListener('abort', onAbort, { once: true })
  })
}

function sameRect(a: DOMRect, b: DOMRect): boolean {
  return a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height
}

/** Scroll the element into view (centre, nearest), then wait until its box has stopped moving. */
export function revealElement(el: Element, opts: { instant: boolean; signal: AbortSignal }): Promise<void> {
  el.scrollIntoView?.({ block: 'center', inline: 'nearest', behavior: opts.instant ? 'auto' : 'smooth' })
  if (opts.instant || opts.signal.aborted || typeof requestAnimationFrame !== 'function') return Promise.resolve()

  return new Promise((resolve) => {
    let last = el.getBoundingClientRect()
    let still = 0
    let frame = 0
    const started = performance.now()
    const finish = () => {
      cancelAnimationFrame(frame)
      clearTimeout(cap)
      opts.signal.removeEventListener('abort', finish)
      resolve()
    }
    const tick = () => {
      const rect = el.getBoundingClientRect()
      still = sameRect(rect, last) ? still + 1 : 0
      last = rect
      if (still >= STILL_FRAMES && performance.now() - started >= REVEAL_SETTLE_MS) finish()
      else frame = requestAnimationFrame(tick)
    }
    const cap = setTimeout(finish, REVEAL_CAP_MS)
    opts.signal.addEventListener('abort', finish, { once: true })
    frame = requestAnimationFrame(tick)
  })
}
