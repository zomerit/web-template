import type { BadgeColor } from '../../ui/Badge'
import type { PersonStatus } from './people-transport'

/** The chip for a status; Active has none (RFC 0124 §5). */
export const STATUS_CHIP: Record<PersonStatus, { label: string; color: BadgeColor } | null> = {
  active: null,
  invited: { label: 'Invited', color: 'default' },
  expired: { label: 'Invitation expired', color: 'warning' },
  suspended: { label: 'Suspended', color: 'destructive' },
}

export const STATUS_FILTER = [
  { value: '', label: 'Any status' },
  { value: 'active', label: 'Active' },
  { value: 'invited', label: 'Invited' },
  { value: 'expired', label: 'Invitation expired' },
  { value: 'suspended', label: 'Suspended' },
]

export const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback
