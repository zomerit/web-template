import type { AccessCatalog, EditorRole } from '@internal/lib/access/types'

/** The vocabulary and roles the editor's tests and the kit playground share. */
export const catalogFixture: AccessCatalog = {
  actions: [
    { key: 'view', label: 'View', implies: [] },
    { key: 'edit', label: 'Edit', implies: ['view'] },
    { key: 'delete', label: 'Delete', implies: ['edit'] },
    { key: 'approve', label: 'Approve', implies: ['view'] },
  ],
  resources: [
    { key: 'report', label: 'Reports', actions: ['view', 'edit', 'delete'], records: true },
    { key: 'invoice', label: 'Invoices', actions: ['view', 'edit', 'approve'], records: false },
  ],
  permissions: [
    { key: 'admin-panel', label: 'Admin panel', grants: [{ action: '*', resource: 'admin-panel/*' }] },
    { key: 'approve-invoices', label: 'Approve invoices', grants: [{ action: 'approve', resource: 'invoice' }] },
  ],
  defaultRole: 'user',
}

export const role = (key: string, patch: Partial<EditorRole> = {}): EditorRole => ({
  key,
  name: key[0].toUpperCase() + key.slice(1),
  source: 'declared',
  includes: [],
  statements: [],
  ...patch,
})
