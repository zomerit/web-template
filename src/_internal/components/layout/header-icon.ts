import { cn } from '@internal/lib'
import type { ActionPlacement, HeaderAction } from './types'
import { useLayoutCapabilities } from './use-layout-capabilities'

/**
 * A 40px target on touch, 32 where the pointer is a mouse — these sit in the top corner, the
 * part of a phone a thumb reaches for worst. `active:` paints a filled disc *while* the finger
 * is down (see `.tap-target`), which is the whole of what makes a native button feel answered.
 */
export const headerIcon = (danger: boolean, circle: boolean, accent: boolean) =>
  cn(
    'hit-area flex items-center justify-center w-10 h-10 md:w-8 md:h-8 shrink-0 cursor-pointer tap-target',
    'transition-[background-color,color,transform] duration-fast active:scale-[0.9]',
    // `accent` is the one action the surface exists to invite, so it carries the theme's fill
    // rather than a glyph the eye has to find. Its ink is `primary-foreground`, never
    // `text-primary` — that would be the accent on top of itself.
    accent
      ? 'rounded-full bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-hover'
      : circle
        ? 'rounded-full bg-muted text-foreground hover:bg-border active:bg-border-strong'
        : cn(
            // No fill at rest: a round button lifted off the header by a soft shadow-raised marks the
            // target without a disc of colour competing with the title. A shadow-raised is black, so on
            // a dark surface it would vanish — there a faint ring draws the same edge.
            'rounded-full shadow-raised dark:ring-1 dark:ring-border active:bg-border',
            'transition-[background-color,color,transform,box-shadow]',
            danger
              ? 'text-destructive hover:bg-destructive-subtle hover:text-destructive-subtle-foreground active:bg-destructive-subtle'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground active:text-foreground'
          )
  )

export const placementOf = (a: HeaderAction): ActionPlacement => a.placement ?? 'secondary'

/** The glyph size every header uses: the larger one under a finger. */
export function useHeaderIconSize(): 'md' | 'lg' {
  return useLayoutCapabilities().navLeadingDrawer ? 'lg' : 'md'
}

/**
 * The back button of a list/detail stack on a phone — a screen-mode sidebar's page, the aside as
 * a page. The only way back there, so a big round thumb target pulled toward the edge.
 */
export const headerBackClass =
  'hit-area flex items-center justify-center -ms-1.5 w-11 h-11 rounded-full bg-muted text-foreground hover:bg-border active:scale-[0.96] transition-[background-color,transform] duration-fast shrink-0 cursor-pointer'

/** Class of an icon-only header button, for chrome drawn beside the actions (back, pin, close). */
export function headerIconClass(opts: { active?: boolean } = {}) {
  return cn(headerIcon(false, false, false), opts.active && 'text-primary hover:text-primary-hover')
}
