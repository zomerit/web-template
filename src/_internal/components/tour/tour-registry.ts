import { useSyncExternalStore } from 'react'
import type { Tour, TourProgress } from './tour-types'

// Every mounted `TourHost` registers here, so a Get help page anywhere in the app can list the
// tours (`useTours`) and play one (`startTour`) — `TourHost` is a leaf, so a React context could not
// reach its siblings. More than one host can be mounted (a kit page with two examples, an app with
// a host per area): a start goes to the host that has the tour.

type Snapshot = { tours: Tour[]; progress: TourProgress[] }

export type StartTourOptions = {
  /**
   * Play it only if this person has never seen this version of it (started, finished, skipped or
   * declined), and not while automatic tours are off (`?tour=none`). For a feature tour started by
   * the feature itself — after its first use, say — rather than by a person asking for it.
   */
  once?: boolean
}

export type TourHostEntry = {
  tours: Tour[]
  progress: TourProgress[]
  start(id: string, opts?: StartTourOptions): void
  unknown(id: string): void
}

const hosts = new Map<string, TourHostEntry>()
let snapshot: Snapshot = { tours: [], progress: [] }
const listeners = new Set<() => void>()
/** A start asked for before any host mounted (a button on the first screen) waits here. */
let queued: { id: string; opts?: StartTourOptions } | null = null

function rebuild() {
  const entries = [...hosts.values()]
  snapshot = { tours: entries.flatMap((h) => h.tours), progress: entries.flatMap((h) => h.progress) }
  listeners.forEach((l) => l())
}

/** Register or update a host; returns its removal. */
export function registerHost(key: string, entry: TourHostEntry): () => void {
  hosts.set(key, entry)
  rebuild()
  if (queued && entry.tours.some((t) => t.id === queued?.id)) {
    const { id, opts } = queued
    queued = null
    entry.start(id, opts)
  }
  return () => {
    if (hosts.get(key) === entry) hosts.delete(key)
    rebuild()
  }
}

/**
 * Play a tour now, whatever its trigger and whatever the person did with it before (RFC 0126 §10.2)
 * — or, with `once`, only if they haven't seen it yet.
 */
export function startTour(id: string, opts?: StartTourOptions): void {
  const entries = [...hosts.values()]
  const owner = entries.find((h) => h.tours.some((t) => t.id === id))
  if (owner) owner.start(id, opts)
  else if (entries.length > 0) {
    if (!opts?.once) entries[0].unknown(id)
  } else queued = { id, opts }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The app's tours, the person's progress with them, and a way to play one — for a Get help page. */
export function useTours(): Snapshot & { start: (id: string) => void } {
  const current = useSyncExternalStore(subscribe, () => snapshot)
  return { ...current, start: startTour }
}

/** Tests only. */
export function resetTourRegistry() {
  hosts.clear()
  queued = null
  rebuild()
}
