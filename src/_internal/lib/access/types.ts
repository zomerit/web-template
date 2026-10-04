import type { Effect } from './evaluate'

// The shapes of the access admin API (RFC 0112 §9), as the editor and `accessApi` use them.

export type AccessAction = { key: string; label: string; implies: string[] }
export type AccessResource = { key: string; label: string; actions: string[]; records: boolean }
export type AccessPermission = {
  key: string
  label: string
  description?: string
  grants: { action: string; resource: string }[]
}
export type AccessCatalog = {
  actions: AccessAction[]
  resources: AccessResource[]
  permissions: AccessPermission[]
  defaultRole: string
}

/** One statement as stored: a permission key, or an action on a resource. */
export type EditorStatement = { effect: Effect; permission?: string; action?: string; resource?: string }

export type EditorRole = {
  /** Present for a role already saved; absent for one added in the editor and not yet saved. */
  id?: string
  key: string
  name: string
  description?: string | null
  /** `declared` roles come from access.json — read-only in the running app (`mode: 'app'`). */
  source: 'declared' | 'app'
  /** Keys of the roles this role includes. */
  includes: string[]
  statements: EditorStatement[]
  memberCount?: number
}

export type EditorAccountStatements = {
  accountId: string
  label: string
  statements: EditorStatement[]
}

export type AccessExplanation = {
  decision: boolean
  by?: { effect: Effect; action: string; resource: string; via?: string }
}

export type AccessMembers = {
  accounts: { id: string; email: string | null; name: string | null }[]
  includes: string[]
}
