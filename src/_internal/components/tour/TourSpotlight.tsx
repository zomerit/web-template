import { useEffect, useRef } from 'react'

// RFC 0126 §5.1 / §7.6 — dims the app with a cut-out and a ring around the target. It is part of
// the tour's layer, so it also takes every click on the page while a tour runs.

const PAD = 6

const s = {
  // The scrim is the box-shadow of the cut-out, so the cut-out moves and the dimming follows it.
  hole: 'pointer-events-none fixed rounded-lg ring-2 ring-primary shadow-[0_0_0_200vmax_color-mix(in_srgb,var(--color-overlay)_60%,transparent)] motion-safe:transition-[top,left,width,height] motion-safe:duration-slow',
  full: 'pointer-events-none fixed inset-0 bg-[color-mix(in_srgb,var(--color-overlay)_60%,transparent)]',
  catcher: 'fixed inset-0',
}

export interface TourSpotlightProps {
  /** null: no target — dim the whole screen (a card-only step, the intro and outro). */
  target: Element | null
}

function place(hole: HTMLDivElement, target: Element) {
  const r = target.getBoundingClientRect()
  hole.style.top = `${r.top - PAD}px`
  hole.style.left = `${r.left - PAD}px`
  hole.style.width = `${r.width + PAD * 2}px`
  hole.style.height = `${r.height + PAD * 2}px`
}

export function TourSpotlight({ target }: TourSpotlightProps) {
  const holeRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const hole = holeRef.current
    if (!hole || !target) return
    let frame = 0
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => place(hole, target))
    }
    place(hole, target)
    const resize = new ResizeObserver(update)
    resize.observe(target)
    window.addEventListener('scroll', update, { capture: true, passive: true })
    window.addEventListener('resize', update)
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      window.removeEventListener('scroll', update, { capture: true })
      window.removeEventListener('resize', update)
    }
  }, [target])

  return (
    <div data-component="TourSpotlight">
      {/* Takes clicks anywhere on the page: the app can't be used while a tour runs. */}
      <div data-part="scrim" className={s.catcher} />
      {target ? <div ref={holeRef} data-part="ring" className={s.hole} /> : <div className={s.full} />}
    </div>
  )
}
