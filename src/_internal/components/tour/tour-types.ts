// RFC 0126 — Quick help. A tour is code, written beside the screens it points at, one per
// `<id>.tour.ts` file. Steps find controls by anchor (`data-tour="…"`); the kit draws anchors on
// its own chrome (`nav:<href>`, `page-action:<name>`, `panel:<id>`, …).

/** A `data-tour` anchor name. Names with a `:` are the kit's own. */
export type TourAnchor = string

/** Relative to the app: a path, or a query on the current page. Never a page load. */
export type TourRoute = `/${string}` | `?${string}`

// The progress shapes live with the client that stores them (`@internal/lib`, the lower layer).
export type { TourProgress, TourStatus, TourVariant } from '../../lib/tour-progress'

export type TourStep = {
  /** Stable within the tour; recorded as progress. */
  id: string
  /** The card's big caption. */
  title: string
  /** A sentence or two. It must make sense without seeing the pointer: name the control by its label. */
  body?: string
  /** Set-up before the pointer moves, with no pretend click: go to a route, or quietly open something. */
  before?: { navigate: TourRoute } | { click: TourAnchor }
  /** What the pointer goes to. Leave it out for a card-only step. */
  target?: TourAnchor
  /**
   * The target may legitimately be missing (a role hides it, the person has nothing there yet). If
   * so, the card shows its text without a pointer and without the development "Step skipped" notice.
   */
  optional?: boolean
  /** What the pretend click does: go to a route, or fire a real click on the target. Leave it out to only point. */
  after?: { navigate: TourRoute } | 'click'
}

export type TourTrigger =
  /** Plays once for people who started using the app on or after `since` (an ISO date). */
  | { firstRun: { since: string } }
  /** Offered in the notification area to people who were already using the app before `from`. */
  | { announce: { from: string; until?: string } }
  /** Only from a `?tour=<id>` link or `startTour(id)`. */
  | 'link'

export type Tour = {
  /** kebab-case, at most 64 characters. Used in `?tour=` links and stored as progress. */
  id: string
  /** Bump it to play a first-run tour again for people who finished an older version. Default 1. */
  version?: number
  title: string
  description?: string
  trigger: TourTrigger
  desktop: TourStep[]
  /** The phone version (compact width). `false`: this tour doesn't play on a phone. */
  mobile: TourStep[] | false
}
