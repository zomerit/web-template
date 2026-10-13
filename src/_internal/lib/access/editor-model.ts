import { compile, decide, explain, type Catalog, type RawStatement } from './evaluate'
import type { AccessCatalog, EditorAccountStatements, EditorRole, EditorStatement } from './types'

// The pure half of `AccessEditor` (RFC 0112 §8): which level a policy needs, and how a cell, a
// checklist box or a preset reads and writes statements. No React, so it is tested as a table.

export type EditorLevel = 1 | 2 | 3 | 4 | 5
export type CellState = 'none' | 'allow' | 'deny'
export type Preset = 'viewer' | 'editor' | 'admin' | 'blank'

export const BUILT_IN_ROLES = ['admin', 'user']

export const LEVEL_LABELS: Record<EditorLevel, string> = {
  1: 'Admin & User',
  2: 'Roles',
  3: 'Permissions',
  4: 'Resources',
  5: 'Allow & Deny',
}

const isPermission = (statement: EditorStatement) => statement.permission !== undefined
const isDeny = (statement: EditorStatement) => statement.effect === 'deny'

/** Why the policy can't be shown at a lower level, or null when it can. */
export function levelReason(
  roles: EditorRole[],
  people: EditorAccountStatements[] = []
): { level: EditorLevel; reason: string | null } {
  const denying = roles.find((role) => role.statements.some(isDeny))
  if (denying) return { level: 5, reason: `${denying.name} has a Deny` }
  const person = people.find((entry) => entry.statements.length > 0)
  if (person) return { level: 5, reason: `${person.label} has their own access rules` }

  const raw = roles.find((role) => role.key !== 'admin' && role.statements.some((s) => !isPermission(s)))
  if (raw) return { level: 4, reason: `${raw.name} grants access to specific resources` }

  // The User role's checklist is level 1's own question ("what can every signed-in user do?").
  const checklist = roles.find((role) => role.key !== 'admin' && role.key !== 'user' && role.statements.length > 0)
  if (checklist) return { level: 3, reason: `${checklist.name} has a permissions checklist` }

  const custom = roles.find((role) => !BUILT_IN_ROLES.includes(role.key))
  if (custom) return { level: 2, reason: `The app has its own roles, like ${custom.name}` }
  return { level: 1, reason: null }
}

export const minLevel = (roles: EditorRole[], people?: EditorAccountStatements[]): EditorLevel =>
  levelReason(roles, people).level

/** A role's key from its name — kebab-case, unique among `taken`. */
export function roleKey(name: string, taken: string[]): string {
  // Runs of anything else become one `-`, so at most one is left at each end to drop.
  const base =
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'role'
  const start = /^[a-z]/.test(base) ? base : `role-${base}`
  let key = start
  for (let n = 2; taken.includes(key); n++) key = `${start}-${n}`
  return key
}

export function presetStatements(preset: Preset): EditorStatement[] {
  switch (preset) {
    case 'viewer':
      return [{ effect: 'allow', action: 'view', resource: '*' }]
    case 'editor':
      return [{ effect: 'allow', action: 'edit', resource: '*' }]
    case 'admin':
      return [{ effect: 'allow', action: '*', resource: '*' }]
    default:
      return []
  }
}

// ── level 3: the permissions checklist ──────────────────────────────────────────────────────────

export const hasPermission = (statements: EditorStatement[], key: string) =>
  statements.some((s) => s.effect === 'allow' && s.permission === key)

export function setPermission(statements: EditorStatement[], key: string, on: boolean): EditorStatement[] {
  const without = statements.filter((s) => !(s.effect === 'allow' && s.permission === key))
  return on ? [...without, { effect: 'allow', permission: key }] : without
}

// ── levels 4–5: the grid ────────────────────────────────────────────────────────────────────────

const isCell = (s: EditorStatement, resource: string, action: string) =>
  s.permission === undefined && s.resource === resource && s.action === action

/** The raw statement for this cell, ignoring what is implied. */
export function cellState(statements: EditorStatement[], resource: string, action: string): CellState {
  const found = statements.find((s) => isCell(s, resource, action))
  return found ? found.effect : 'none'
}

export function setCellState(
  statements: EditorStatement[],
  resource: string,
  action: string,
  state: CellState
): EditorStatement[] {
  const without = statements.filter((s) => !isCell(s, resource, action))
  return state === 'none' ? without : [...without, { effect: state, action, resource }]
}

/** none → allow → deny → none; without Deny (levels < 5) only none ↔ allow. */
export function nextCellState(state: CellState, allowDeny: boolean): CellState {
  if (state === 'none') return 'allow'
  if (state === 'allow') return allowDeny ? 'deny' : 'none'
  return 'none'
}

export type CellView = {
  state: CellState
  /** Shown but not toggled here: it follows from another cell, a permission or a wildcard. */
  implied: boolean
  /** The permission it came through, when it did. */
  via?: string
}

/** What the cell shows: the raw state, or what the role's other statements and implication give it. */
export function cellView(statements: EditorStatement[], resource: string, action: string, catalog: Catalog): CellView {
  const raw = cellState(statements, resource, action)
  if (raw !== 'none') return { state: raw, implied: false }
  const { decision, by } = explain(compile(toRaw(statements), catalog), action, resource)
  if (by) return { state: decision ? 'allow' : 'deny', implied: true, via: by.via }
  return { state: 'none', implied: false }
}

/** Statements as the evaluator reads them; a malformed one (neither a permission nor a full pair) is dropped. */
export function toRaw(statements: EditorStatement[]): RawStatement[] {
  return statements.flatMap((s): RawStatement[] =>
    s.permission !== undefined
      ? [{ effect: s.effect, permission: s.permission }]
      : s.action && s.resource
        ? [{ effect: s.effect, action: s.action, resource: s.resource }]
        : []
  )
}

/** The editor's catalog as the evaluator's. */
export function toEvaluatorCatalog(catalog: AccessCatalog): Catalog {
  return {
    actions: Object.fromEntries(catalog.actions.map((a) => [a.key, { implies: a.implies }])),
    permissions: Object.fromEntries(catalog.permissions.map((p) => [p.key, { grants: p.grants }])),
  }
}

/** Statements naming one record of `type` — the "Specific records" rows. */
export const recordStatements = (statements: EditorStatement[], type: string) =>
  statements.filter(
    (s) => s.permission === undefined && s.resource?.startsWith(`${type}/`) && !s.resource.endsWith('/*')
  )

export const recordId = (statement: EditorStatement) => statement.resource?.split('/').slice(1).join('/') ?? ''

/** Whether the role would allow the cell right now — for the summary line under a role. */
export const allows = (statements: EditorStatement[], catalog: Catalog, action: string, resource: string) =>
  decide(compile(toRaw(statements), catalog), action, resource)
