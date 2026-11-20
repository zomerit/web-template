/* eslint-disable kit/no-physical-side -- physical on purpose: the pointer is placed at viewport coordinates measured from the target (RFC 0151 §4.1) */
import { useImperativeHandle, useRef, type Ref } from 'react'
import {
  canAnimate,
  distance,
  glideDuration,
  glidePath,
  prefersReducedMotion,
  settleAnimation,
  type Point,
} from './glide'

// RFC 0126 §5 — the pretend pointer: a large cursor under a mouse, a touch dot under a finger. It
// is decoration (`aria-hidden`) — every step's text stands on its own.

export type TourPointerKind = 'cursor' | 'finger'

export interface TourPointerHandle {
  placeAt(point: Point): void
  glideTo(point: Point, signal: AbortSignal): Promise<void>
  press(signal: AbortSignal): Promise<void>
  show(): void
  hide(): void
  position(): Point
}

export interface TourPointerProps {
  kind: TourPointerKind
  ref?: Ref<TourPointerHandle>
}

const EASE = 'cubic-bezier(.45,0,.2,1)'

const s = {
  root: 'pointer-events-none fixed left-0 top-0 z-tour-pointer opacity-0 will-change-transform data-[visible=true]:opacity-100 motion-safe:transition-opacity motion-safe:duration-base',
  glyph: {
    cursor: 'block h-9 w-9 origin-top-left drop-shadow-md',
    finger:
      'block h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-foreground/80 bg-foreground/20 shadow-overlay',
  },
  ripple: {
    cursor: 'absolute -left-4 -top-4 h-8 w-8 rounded-full border-2 border-primary opacity-0',
    finger: 'absolute -left-5.5 -top-5.5 h-11 w-11 rounded-full border-2 border-primary opacity-0',
  },
}

function transformAt(p: Point): string {
  return `translate(${p.x}px, ${p.y}px)`
}

export function TourPointer({ kind, ref }: TourPointerProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const glyphRef = useRef<HTMLSpanElement>(null)
  const rippleRef = useRef<HTMLSpanElement>(null)
  const at = useRef<Point>({ x: 0, y: 0 })

  useImperativeHandle(ref, () => {
    const place = (point: Point) => {
      at.current = point
      if (rootRef.current) rootRef.current.style.transform = transformAt(point)
    }
    return {
      placeAt: place,
      async glideTo(point, signal) {
        const root = rootRef.current
        if (!root || !canAnimate(root) || prefersReducedMotion()) return place(point)
        const from = at.current
        const path = glidePath(from, point, { width: window.innerWidth, height: window.innerHeight })
        const animation = root.animate(
          path.map((p) => ({ transform: transformAt(p) })),
          { duration: glideDuration(distance(from, point)), easing: EASE, fill: 'forwards' }
        )
        await settleAnimation(animation, signal)
        place(point)
        animation.cancel()
      },
      async press(signal) {
        const glyph = glyphRef.current
        const ripple = rippleRef.current
        if (!glyph || !ripple || !canAnimate(glyph) || prefersReducedMotion()) return
        const squeeze = kind === 'finger' ? 'translate(-50%, -50%) scale' : 'scale'
        const pressing = glyph.animate(
          [
            { transform: `${squeeze}(1)` },
            { transform: `${squeeze}(0.85)`, offset: 0.36 },
            { transform: `${squeeze}(1)` },
          ],
          { duration: 250, easing: 'ease-out' }
        )
        const rippling = ripple.animate(
          [
            { transform: 'scale(0.4)', opacity: 0.5 },
            { transform: 'scale(2.5)', opacity: 0 },
          ],
          { duration: 420, easing: 'ease-out' }
        )
        await Promise.all([settleAnimation(pressing, signal), settleAnimation(rippling, signal)])
      },
      show() {
        rootRef.current?.setAttribute('data-visible', 'true')
      },
      hide() {
        rootRef.current?.removeAttribute('data-visible')
      },
      position: () => at.current,
    }
  }, [kind])

  return (
    <div ref={rootRef} aria-hidden="true" data-component="TourPointer" data-kind={kind} className={s.root}>
      <span ref={rippleRef} data-part="ripple" className={s.ripple[kind]} />
      {kind === 'cursor' ? (
        <span ref={glyphRef} className={s.glyph.cursor}>
          <svg viewBox="0 0 24 24" className="h-full w-full">
            <path
              d="M3 2 L3 19.5 L7.6 15.2 L10.6 22 L13.6 20.7 L10.7 14 L17 14 Z"
              fill="white"
              stroke="#111"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      ) : (
        <span ref={glyphRef} className={s.glyph.finger} />
      )}
    </div>
  )
}
