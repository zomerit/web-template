import { type ReactNode } from 'react'
import { cn } from '@internal/lib'
import { HeaderRow } from './HeaderRow'
import type { HeaderAction } from './types'
import { HEADER_HAIRLINE_STYLE } from './use-header-progress'
import { useLayoutCapabilities } from './use-layout-capabilities'
import { useSafeTopBand } from './use-safe-top-band'

const s = {
  /**
   * Floating over the list rather than sitting on a plate above it, so a couple of rows stay
   * readable behind the title, and the large title dissolves into it on the way past.
   *
   * At compact width the sidebar is the whole screen (NavSidebar `fluid`) and the header runs
   * into the status-bar band, so it is a scrim, not glass: the page's own surface, solid through
   * the band (`--safe-top`) and fading to nothing at the header's bottom edge. Rows scrolling up
   * dissolve into it and the band reads as part of the page rather than a strip laid over it.
   * No line there — it would cut the fade in two.
   *
   * At regular width it stays glass, with the hairline every region header shares (see
   * `HEADER_HAIRLINE_STYLE`). The tint is the sidebar's own surface at 70%, never a second
   * colour: a header a shade off the list behind it doesn't read as glass, it reads as a grey
   * band the blur smears into a gradient. That is also why there is no `backdrop-saturate` here —
   * saturating a near-grey backdrop pushes a hue out of it that belongs to nothing on screen.
   */
  root: (compact: boolean) =>
    cn(
      'absolute inset-x-0 top-0 z-raised shrink-0',
      compact
        ? 'bg-[linear-gradient(to_bottom,var(--color-surface)_var(--safe-top,0px),transparent)]'
        : 'border-b backdrop-blur-xl bg-surface-sunken/70 dark:bg-surface/70',
      compact
        ? '[@media(prefers-reduced-transparency:reduce)]:bg-surface'
        : '[@media(prefers-reduced-transparency:reduce)]:bg-surface-sunken [@media(prefers-reduced-transparency:reduce)]:dark:bg-surface',
      '[@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none'
    ),
  // In flow instead of floating — for a `<Sidebar scrollable={false}>`, which owns its own
  // scrolling (or none) and so has nothing to pass behind the header.
  rootStatic: (compact: boolean) => cn('shrink-0', compact ? 'bg-surface' : 'bg-surface-sunken dark:bg-surface'),
}

interface SidebarHeaderProps {
  title: string
  /** Makes the title a link to this in-app path. */
  titleTo?: string
  actions?: HeaderAction[]
  /** Rendered before the title — a back affordance, a picker, an avatar. */
  leading?: ReactNode
  /**
   * The title is the collapsed half of a large-title pair: hidden at rest, fading in as the
   * large title below scrolls up behind this bar. Driven entirely by `--header-progress`,
   * which `<Sidebar>` writes on the surface around us — no re-render per scroll frame.
   */
  titleFollowsScroll?: boolean
  /** False for a `<Sidebar scrollable={false}>`: nothing scrolls past, so nothing floats. */
  floating?: boolean
  /**
   * The header is the top of the app on this screen — a screen-mode sidebar with no HeaderBar
   * over it — so it runs its own material into the status-bar band instead of letting the shell
   * fill it (see `useSafeTopBand`). `<Sidebar>` decides; the header never guesses.
   */
  ownsSafeTop?: boolean
}

export function SidebarHeader({
  title,
  titleTo,
  actions,
  leading,
  titleFollowsScroll = false,
  floating = true,
  ownsSafeTop = false,
}: SidebarHeaderProps) {
  const { navLeadingDrawer: compact } = useLayoutCapabilities()
  useSafeTopBand(ownsSafeTop)
  // A sidebar with no title and no actions (a bare tree) has no header row to line up — an empty
  // one would only push the list down. The root stays for the status-bar band and the hairline.
  const empty = !title && !leading && !actions?.length

  return (
    <div
      className={cn(
        floating ? s.root(compact) : s.rootStatic(compact),
        // Material all the way to the top edge: the rows pass up through the band and fade into
        // it, which is the whole reason this header can own it. The padding keeps the row clear
        // of the clock. `<Sidebar>` measures the taller bar, so the list follows.
        ownsSafeTop && 'pt-[var(--safe-top)]'
      )}
      data-component="SidebarHeader"
      style={floating && !compact ? HEADER_HAIRLINE_STYLE : undefined}
    >
      {!empty && (
        <HeaderRow
          region="sidebar"
          title={title}
          titleTo={titleTo}
          leading={leading}
          actions={actions}
          // Fallback 0, not 1: at rest the large title below carries the name, and until the
          // first scroll frame writes the property this is the only value there is.
          titleStyle={titleFollowsScroll ? { opacity: 'var(--header-progress, 0)' } : undefined}
        />
      )}
    </div>
  )
}
