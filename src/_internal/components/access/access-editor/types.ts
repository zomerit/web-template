import { kitMessages } from '@internal/lib'
import type { AccessCatalog, AccessExplanation, EditorAccountStatements, EditorRole } from '@internal/lib/access/types'

export type AccessEditorChange = { roles: EditorRole[]; people?: EditorAccountStatements[] }

export type AccessEditorProps = {
  catalog: AccessCatalog
  roles: EditorRole[]
  /** Level 5's People tab — statements on single accounts. Omitted in the Studio. */
  people?: EditorAccountStatements[]
  /** `declare` edits access.json's roles (the Studio); `app` shows declared roles read-only (RFC 0112 §7.3). */
  mode: 'declare' | 'app'
  onChange(next: AccessEditorChange): void
  /** Check access (level 5): answers "can this account do this?" and names the deciding statement. */
  check?(query: { accountId: string; action: string; resource: string }): Promise<AccessExplanation>
  /** Disables every control, e.g. while a save is in flight. */
  disabled?: boolean
}

/** What every view receives. */
export type ViewProps = {
  catalog: AccessCatalog
  roles: EditorRole[]
  mode: AccessEditorProps['mode']
  disabled?: boolean
  /** Replaces one role (matched by key) and reports the change. */
  updateRole(key: string, patch: Partial<EditorRole>): void
}

/** Admin is built in and locked; in the running app a declared role is the builder's. */
export const isLocked = (role: EditorRole, mode: AccessEditorProps['mode']) =>
  role.key === 'admin' || (mode === 'app' && role.source === 'declared')

export const lockReason = (role: EditorRole, mode: AccessEditorProps['mode']) =>
  role.key === 'admin'
    ? kitMessages().access.lockAdmin
    : mode === 'app' && role.source === 'declared'
      ? kitMessages().access.lockDeclared
      : null
