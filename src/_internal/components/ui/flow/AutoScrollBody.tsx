import { useEffect, useRef, useState } from 'react'
import { cn } from '../../../lib'

const s = {
  wrap: 'relative',
  // The mask fades the clipped first line into transparency instead of
  // hard-cutting it (an overlay shadow can't hide the text underneath).
  // The mask is animated via --scroll-fade so toggling it doesn't pop.
  scroller: (scrolled: boolean) =>
    cn(
      'overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
      'transition-[--scroll-fade] duration-300 [mask-image:linear-gradient(to_bottom,transparent_0,black_var(--scroll-fade))]',
      scrolled ? '[--scroll-fade:1.75rem]' : '[--scroll-fade:0rem]'
    ),
}

/**
 * Height-clamped body for a step card whose content grows while the step runs.
 * New rows animate-scroll into view at the bottom (instant on first mount, so
 * settled cards restored from a saved flow don't animate); the scrollbar is
 * hidden and the clipped top line fades out to signal more content above.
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

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const scrollToEnd = (behavior: ScrollBehavior) => el.scrollTo({ top: el.scrollHeight, behavior })
    scrollToEnd('instant')
    const observer = new MutationObserver(() => scrollToEnd('smooth'))
    observer.observe(el, { childList: true, subtree: true, characterData: true })
    return () => observer.disconnect()
  }, [])

  return (
    <div className={s.wrap}>
      <div
        ref={ref}
        className={cn(maxHeight, s.scroller(scrolled))}
        onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 2)}
      >
        {children}
      </div>
    </div>
  )
}
