import { kitMessages } from '@internal/lib'
import type { BadgeColor } from '../../ui/Badge'
import type { PersonStatus } from './people-transport'

/** The chip for a status; Active has none (RFC 0124 §5). Read at render, so the words follow `setKitMessages`. */
export function statusChip(status: PersonStatus): { label: string; color: BadgeColor } | null {
  const m = kitMessages().people
  if (status === 'invited') return { label: m.invited, color: 'default' }
  if (status === 'expired') return { label: m.expired, color: 'warning' }
  if (status === 'suspended') return { label: m.suspended, color: 'destructive' }
  return null
}

/** The Status filter's choices; nothing picked reads as "Any status" (its placeholder). */
export function statusFilter() {
  const m = kitMessages().people
  return [
    { value: 'active', label: m.active },
    { value: 'invited', label: m.invited },
    { value: 'expired', label: m.expired },
    { value: 'suspended', label: m.suspended },
  ]
}

export const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback

/** A join (or invitation) date as a calendar date — "12 Oct 2026" — or a dash when unknown. */
export const formatJoined = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
