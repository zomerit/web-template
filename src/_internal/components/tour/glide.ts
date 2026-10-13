// RFC 0126 §5.1 — the pointer's path from where it is to the target: a gentle curve, longer for a
// longer way, bending towards the screen's centre so it never leaves the viewport.

export type Point = { x: number; y: number }

const FRAMES = 24
const BEND = 0.12
const MAX_BEND_PX = 120

export function glideDuration(distancePx: number): number {
  return Math.min(1100, Math.max(450, 350 + 0.6 * distancePx))
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

/** Points along a quadratic Bézier from `from` to `to`, first and last exact. */
export function glidePath(from: Point, to: Point, viewport: { width: number; height: number }): Point[] {
  const d = distance(from, to)
  const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }
  let control = mid
  if (d > 0) {
    const offset = Math.min(d * BEND, MAX_BEND_PX)
    // The two perpendiculars; take the one pointing towards the viewport's centre.
    const nx = -(to.y - from.y) / d
    const ny = (to.x - from.x) / d
    const centre = { x: viewport.width / 2, y: viewport.height / 2 }
    const toCentre = (centre.x - mid.x) * nx + (centre.y - mid.y) * ny
    const sign = toCentre >= 0 ? 1 : -1
    control = { x: mid.x + sign * nx * offset, y: mid.y + sign * ny * offset }
  }
  const points: Point[] = []
  for (let i = 0; i <= FRAMES; i++) {
    const t = i / FRAMES
    const u = 1 - t
    points.push({
      x: u * u * from.x + 2 * u * t * control.x + t * t * to.x,
      y: u * u * from.y + 2 * u * t * control.y + t * t * to.y,
    })
  }
  points[0] = { ...from }
  points[FRAMES] = { ...to }
  return points
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

/** Whether this environment can animate (jsdom cannot). */
export function canAnimate(el: Element): boolean {
  return typeof (el as HTMLElement).animate === 'function'
}

/** Resolve when an animation finishes, or at once when the signal aborts (the animation is left at its end). */
export function settleAnimation(animation: Animation, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }
    const onAbort = () => {
      try {
        animation.finish()
      } catch {
        // An animation with infinite duration can't finish; none of ours is.
      }
      done()
    }
    if (signal.aborted) return onAbort()
    signal.addEventListener('abort', onAbort, { once: true })
    animation.finished.then(done, done)
  })
}
