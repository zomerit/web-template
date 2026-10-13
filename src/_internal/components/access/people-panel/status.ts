import type { BadgeColor } from '../../ui/Badge'
import type { PersonStatus } from './people-transport'

/** The chip for a status; Active has none (RFC 0124 §5). */
export const STATUS_CHIP: Record<PersonStatus, { label: string; color: BadgeColor } | null> = {
  active: null,
  invited: { label: 'Invited', color: 'default' },
  expired: { label: 'Invitation expired', color: 'warning' },
  suspended: { label: 'Suspended', color: 'destructive' },
}

/** The Status filter's choices; nothing picked reads as "Any status" (its placeholder). */
export const STATUS_FILTER = [
  { value: 'active', label: 'Active' },
  { value: 'invited', label: 'Invited' },
  { value: 'expired', label: 'Invitation expired' },
  { value: 'suspended', label: 'Suspended' },
]

export const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback

/** A join (or invitation) date as a calendar date — "12 Oct 2026" — or a dash when unknown. */
export const formatJoined = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
