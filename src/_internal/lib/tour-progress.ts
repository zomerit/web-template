import { getApiBase } from './session-refresh'
import { getToken } from './session-token'

// RFC 0126 §11 — which Quick help tours this person has seen, kept by the platform's tours plugin
// (`/tours/progress`) so a tour finished on a laptop doesn't replay on a phone. Writes go to a small
// local copy first: an unreachable api must not replay a first-run tour on every load.

export type TourVariant = 'desktop' | 'mobile'
export type TourStatus = 'started' | 'completed' | 'skipped' | 'declined'

export type TourProgress = {
  tourId: string
  version: number
  status: TourStatus
  step: string | null
  variant: TourVariant
  updatedAt: string
}

export type TourProgressEntry = Omit<TourProgress, 'updatedAt'>

export type TourProgressStore = {
  load(): Promise<TourProgress[]>
  /** Local first, then the api. Never throws. */
  save(entry: TourProgressEntry): void
}

/** Every key this module writes starts with this; `endSession()` clears them. */
export const TOUR_PROGRESS_KEY_PREFIX = 'tour:progress:'

/** The `acc` claim of the session token, so one browser's copies stay per account. */
function accountId(): string | null {
  const token = getToken()
  const payload = token?.split('.')[1]
  if (!payload) return null
  try {
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    const acc = (JSON.parse(json) as { acc?: unknown }).acc
    return typeof acc === 'string' ? acc : null
  } catch {
    return null
  }
}

function readList(key: string): TourProgress[] {
  try {
    const raw = localStorage.getItem(key)
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    return Array.isArray(parsed) ? (parsed as TourProgress[]) : []
  } catch {
    return []
  }
}

function writeList(key: string, list: TourProgress[]) {
  try {
    if (list.length === 0) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(list))
  } catch {
    // Storage blocked: the api still has it.
  }
}

/** Newest `updatedAt` per tour wins. */
function merge(...lists: TourProgress[][]): TourProgress[] {
  const byTour = new Map<string, TourProgress>()
  for (const entry of lists.flat()) {
    const known = byTour.get(entry.tourId)
    if (!known || entry.updatedAt > known.updatedAt) byTour.set(entry.tourId, entry)
  }
  return [...byTour.values()]
}

async function put(entry: TourProgressEntry): Promise<boolean> {
  const token = getToken()
  try {
    const response = await fetch(`${getApiBase()}/tours/progress/${encodeURIComponent(entry.tourId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ version: entry.version, status: entry.status, step: entry.step, variant: entry.variant }),
    })
    return response.ok
  } catch {
    return false
  }
}

/** The default store: the tours plugin, behind a per-account local copy. */
export function apiTourProgress(): TourProgressStore {
  const keys = () => {
    const acc = accountId() ?? 'anonymous'
    return { copy: `${TOUR_PROGRESS_KEY_PREFIX}${acc}`, pending: `${TOUR_PROGRESS_KEY_PREFIX}${acc}:pending` }
  }

  async function flush() {
    const { pending } = keys()
    const waiting = readList(pending)
    if (waiting.length === 0) return
    const results = await Promise.all(waiting.map((entry) => put(entry)))
    // Keep what failed, and anything saved while we were sending.
    const sent = new Set(waiting.filter((_, i) => results[i]).map((e) => `${e.tourId}@${e.updatedAt}`))
    writeList(
      pending,
      readList(pending).filter((e) => !sent.has(`${e.tourId}@${e.updatedAt}`))
    )
  }

  if (typeof window !== 'undefined') window.addEventListener('online', () => void flush())

  return {
    async load() {
      const { copy, pending } = keys()
      const token = getToken()
      let remote: TourProgress[] | null = null
      try {
        const response = await fetch(`${getApiBase()}/tours/progress`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        if (response.ok) remote = ((await response.json()) as { items?: TourProgress[] }).items ?? []
      } catch {
        remote = null
      }
      const merged = merge(remote ?? readList(copy), readList(pending))
      writeList(copy, merged)
      void flush()
      return merged
    },
    save(entry) {
      const { copy, pending } = keys()
      const row: TourProgress = { ...entry, updatedAt: new Date().toISOString() }
      writeList(copy, merge(readList(copy), [row]))
      writeList(pending, [...readList(pending).filter((e) => e.tourId !== row.tourId), row])
      void flush()
    },
  }
}

/** Progress kept in memory only: tests, demos, the kit's playground. */
export function memoryTourProgress(initial: TourProgress[] = []): TourProgressStore & { entries(): TourProgress[] } {
  let rows = [...initial]
  return {
    load: async () => [...rows],
    save(entry) {
      rows = merge(rows, [{ ...entry, updatedAt: new Date().toISOString() }])
    },
    entries: () => [...rows],
  }
}
