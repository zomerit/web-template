import { useSyncExternalStore } from 'react'
import type { Tour, TourProgress } from './tour-types'

// The mounted `TourHost` publishes its tours and the person's progress here, so a Get help page
// anywhere in the app can list them (`useTours`) and play one (`startTour`) — `TourHost` is a leaf,
// so a React context could not reach its siblings.

type Snapshot = { tours: Tour[]; progress: TourProgress[] }

let snapshot: Snapshot = { tours: [], progress: [] }
const listeners = new Set<() => void>()
let starter: ((id: string) => void) | null = null
/** A start asked for before a host mounted (a button on the first screen) waits here. */
let queued: string | null = null

function emit() {
  listeners.forEach((l) => l())
}

export function publishTours(next: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...next }
  emit()
}

export function registerStarter(start: (id: string) => void): () => void {
  starter = start
  if (queued) {
    const id = queued
    queued = null
    start(id)
  }
  return () => {
    if (starter === start) starter = null
  }
}

/** Play a tour now, whatever its trigger and whatever the person did with it before (RFC 0126 §10.2). */
export function startTour(id: string): void {
  if (starter) starter(id)
  else queued = id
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
  snapshot = { tours: [], progress: [] }
  starter = null
  queued = null
  emit()
}
