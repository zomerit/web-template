import { NOTIFICATION_SEVERITY, type NotificationItem } from '../../ui/notification-item'

export type NotificationEntry = { key: string; item: NotificationItem; seq: number }

export type NotificationSnapshot = {
  entries: ReadonlyMap<string, { item: NotificationItem; seq: number }>
  closed: ReadonlySet<string>
  expanded: boolean
  pinned: boolean
}

export type NotificationStore = {
  set: (key: string, item: NotificationItem | null) => void
  close: (id: string) => void
  setExpanded: (expanded: boolean) => void
  setPinned: (pinned: boolean) => void
  subscribe: (listener: () => void) => () => void
  getSnapshot: () => NotificationSnapshot
  /** Keys already announced to a live region; outlives the area so a remount stays quiet. */
  announced: Set<string>
}

/** A small external store: surfaces own one, only `NotificationArea` subscribes to it. */
export function createNotificationStore(): NotificationStore {
  let snapshot: NotificationSnapshot = { entries: new Map(), closed: new Set(), expanded: false, pinned: true }
  let nextSeq = 0
  const listeners = new Set<() => void>()
  const commit = (next: NotificationSnapshot) => {
    snapshot = next
    listeners.forEach((l) => l())
  }

  return {
    announced: new Set(),
    set(key, item) {
      const existing = snapshot.entries.get(key)
      if (!item && !existing) return
      const entries = new Map(snapshot.entries)
      if (item) entries.set(key, { item, seq: existing?.seq ?? nextSeq++ })
      else entries.delete(key)
      commit({ ...snapshot, entries })
    },
    close(id) {
      if (snapshot.closed.has(id)) return
      commit({ ...snapshot, closed: new Set(snapshot.closed).add(id) })
    },
    setExpanded(expanded) {
      if (snapshot.expanded !== expanded) commit({ ...snapshot, expanded })
    },
    setPinned(pinned) {
      if (snapshot.pinned !== pinned) commit({ ...snapshot, pinned })
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    getSnapshot: () => snapshot,
  }
}

const rank = (a: NotificationEntry, b: NotificationEntry) =>
  NOTIFICATION_SEVERITY[a.item.type] - NOTIFICATION_SEVERITY[b.item.type] || a.seq - b.seq

/**
 * What the area shows: the snapshots merged (surface first, then the shell), closed ids dropped,
 * one entry per `id` (the most severe, then the earliest, wins), ordered error first then by when
 * each was first seen. Keys are namespaced by source so two stores can't collide.
 */
export function visible(...snapshots: NotificationSnapshot[]): NotificationEntry[] {
  const all: NotificationEntry[] = []
  const closed = new Set<string>()
  snapshots.forEach((snap, source) => {
    snap.closed.forEach((id) => closed.add(id))
    snap.entries.forEach(({ item, seq }, key) => {
      // A later source sorts after an earlier one at the same severity.
      all.push({ key: source === 0 ? key : `${source}:${key}`, item, seq: seq + source * 1e9 })
    })
  })
  const byId = new Map<string, NotificationEntry>()
  const result: NotificationEntry[] = []
  for (const entry of all.filter((e) => !(e.item.id && closed.has(e.item.id))).sort(rank)) {
    const id = entry.item.id
    if (id) {
      if (byId.has(id)) continue
      byId.set(id, entry)
    }
    result.push(entry)
  }
  return result
}
