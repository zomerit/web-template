import type { Tour, TourProgress, TourVariant } from './tour-types'

// RFC 0126 §10.1 / §10.3 — what may start by itself: a first-run tour for someone new to the app,
// otherwise an offer of a feature tour to someone who was already using it.

const DAY_MS = 86_400_000
const OFFER_DAYS = 30

export type AutomaticPick = { kind: 'first-run'; tour: Tour } | { kind: 'offer'; tour: Tour } | null

function time(value: string | Date | null | undefined): number | null {
  if (value === null || value === undefined) return null
  const t = value instanceof Date ? value.getTime() : Date.parse(value)
  return Number.isNaN(t) ? null : t
}

export function hasVersionFor(tour: Tour, variant: TourVariant): boolean {
  return variant === 'desktop' || tour.mobile !== false
}

export function pickAutomaticTour(
  tours: Tour[],
  progress: TourProgress[],
  opts: { userSince?: string | Date | null; now: number; variant: TourVariant }
): AutomaticPick {
  const record = new Map(progress.map((p) => [p.tourId, p]))
  const since = time(opts.userSince)

  const firstRun = tours.find((tour) => {
    if (tour.trigger === 'link' || !('firstRun' in tour.trigger)) return false
    if (!hasVersionFor(tour, opts.variant)) return false
    const from = time(tour.trigger.firstRun.since)
    if (since !== null && from !== null && since < from) return false
    const seen = record.get(tour.id)
    return !seen || seen.version < (tour.version ?? 1)
  })
  if (firstRun) return { kind: 'first-run', tour: firstRun }

  const offers = tours
    .flatMap((tour) => {
      if (tour.trigger === 'link' || !('announce' in tour.trigger)) return []
      const from = time(tour.trigger.announce.from)
      if (from === null) return []
      const until = time(tour.trigger.announce.until) ?? from + OFFER_DAYS * DAY_MS
      if (opts.now < from || opts.now >= until) return []
      if (!hasVersionFor(tour, opts.variant) || record.has(tour.id)) return []
      // People who arrived after the feature get the first-run tour, written after it.
      if (since !== null && since >= from) return []
      return [{ tour, from }]
    })
    .sort((a, b) => a.from - b.from)

  return offers[0] ? { kind: 'offer', tour: offers[0].tour } : null
}
