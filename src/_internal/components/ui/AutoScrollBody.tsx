import { useEffect, useRef, useState } from 'react'
import { cn } from '@internal/lib'

const s = {
  wrap: 'relative',
  // The mask fades the clipped first line into transparency instead of
  // hard-cutting it (an overlay shadow-raised can't hide the text underneath).
  // The mask is animated via --scroll-fade so toggling it doesn't pop.
  scroller: (scrolled: boolean) =>
    cn(
      'overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
      'transition-[--scroll-fade] duration-slow [mask-image:linear-gradient(to_bottom,transparent_0,black_var(--scroll-fade))]',
      scrolled ? '[--scroll-fade:1.75rem]' : '[--scroll-fade:0rem]'
    ),
}

/** Slack in px within which the reader counts as parked at the end of the body. */
const AT_END = 8

/**
 * Height-clamped body for a step card whose content grows while the step runs.
 * New rows scroll into view at the bottom; the scrollbar is hidden and the
 * clipped top line fades out to signal more content above.
 *
 * Following is *conditional*: it sticks to the end only while the reader is
 * already parked there, so scrolling up to re-read an earlier row is not undone
 * by the next streamed token. The jump is instant and coalesced to one per
 * frame — a smooth scroll restarted on every mutation of a streaming body never
 * lands, which is what read as flicker.
 *
 * `maxHeight` is a Tailwind max-h class — the default clamps to ~4 text lines.
 */
export function AutoScrollBody({
  children,
  maxHeight = 'max-h-[6.75rem]',
}: {
  children: React.ReactNode
  maxHeight?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [scrolled, setScrolled] = useState(false)
  // Whether to keep the end pinned. Flipped off the moment the reader scrolls
  // away from the end, back on when they return to it.
  const followRef = useRef(true)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    let frame = 0
    const scrollToEnd = () => {
      frame = 0
      if (!followRef.current) return
      // Assigning the same value fires no scroll event, so a self-scroll can
      // never be misread as the reader moving: we always land exactly at the
      // end, which the scroll handler classifies as "still following".
      el.scrollTop = el.scrollHeight
    }
    scrollToEnd()

    // One scroll per frame — a streamed burst fires dozens of mutations.
    const observer = new MutationObserver(() => {
      if (frame) return
      frame = requestAnimationFrame(scrollToEnd)
    })
    observer.observe(el, { childList: true, subtree: true, characterData: true })
    return () => {
      observer.disconnect()
      if (frame) cancelAnimationFrame(frame)
    }
  }, [])

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget
    setScrolled(el.scrollTop > 2)
    followRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < AT_END
  }

  return (
    <div className={s.wrap}>
      <div ref={ref} className={cn(maxHeight, s.scroller(scrolled))} onScroll={handleScroll}>
        {children}
      </div>
    </div>
  )
}
