import { describe, expect, it } from 'vitest'
import {
  cellState,
  cellView,
  hasPermission,
  minLevel,
  nextCellState,
  presetStatements,
  recordId,
  recordStatements,
  roleKey,
  setCellState,
  setPermission,
  toEvaluatorCatalog,
} from './editor-model'
import type { AccessCatalog, EditorAccountStatements, EditorRole, EditorStatement } from './types'

const role = (
  key: string,
  statements: EditorStatement[] = [],
  source: EditorRole['source'] = 'declared'
): EditorRole => ({
  key,
  name: key[0].toUpperCase() + key.slice(1),
  source,
  includes: [],
  statements,
})
const allow = (action: string, resource: string): EditorStatement => ({ effect: 'allow', action, resource })
const deny = (action: string, resource: string): EditorStatement => ({ effect: 'deny', action, resource })
const permission = (key: string): EditorStatement => ({ effect: 'allow', permission: key })

const catalog: AccessCatalog = {
  actions: [
    { key: 'view', label: 'View', implies: [] },
    { key: 'edit', label: 'Edit', implies: ['view'] },
    { key: 'delete', label: 'Delete', implies: ['edit'] },
  ],
  resources: [{ key: 'report', label: 'Reports', actions: ['view', 'edit', 'delete'], records: true }],
  permissions: [{ key: 'reports', label: 'Reports', grants: [{ action: 'edit', resource: 'report' }] }],
  defaultRole: 'user',
}
const evaluator = toEvaluatorCatalog(catalog)

describe('minLevel', () => {
  it.each([
    ['admin and user only', [role('admin'), role('user')], [], 1],
    ['no roles at all', [], [], 1],
    [
      'a permission on user stays level 1 (its inline checklist)',
      [role('admin'), role('user', [permission('reports')])],
      [],
      1,
    ],
    ['a role beyond the built-ins', [role('admin'), role('user'), role('finance')], [], 2],
    ['a permission on another role', [role('admin'), role('user'), role('finance', [permission('reports')])], [], 3],
    ['a raw statement on another role', [role('user'), role('finance', [allow('edit', 'report')])], [], 4],
    ['a raw statement on user', [role('user', [allow('view', 'report')])], [], 4],
    ['admin statements are ignored', [role('admin', [allow('*', '*')]), role('user')], [], 1],
    ['any deny', [role('user'), role('contractor', [deny('edit', 'report')])], [], 5],
    ['a deny on user', [role('user', [deny('view', 'report')])], [], 5],
    [
      'a person with statements',
      [role('user')],
      [{ accountId: 'a', label: 'Sam', statements: [allow('view', 'report')] }],
      5,
    ],
    ['a person with none', [role('user')], [{ accountId: 'a', label: 'Sam', statements: [] }], 1],
  ] as unknown as [string, EditorRole[], EditorAccountStatements[], number][])(
    '%s → %i',
    (_name, roles, people, expected) => {
      expect(minLevel(roles, people)).toBe(expected)
    }
  )
})

describe('roleKey', () => {
  it.each([
    ['Finance', [], 'finance'],
    ['Super user', [], 'super-user'],
    ['  Ops & Support! ', [], 'ops-support'],
    ['Finance', ['finance'], 'finance-2'],
    ['Finance', ['finance', 'finance-2'], 'finance-3'],
    ['2nd line', [], 'role-2nd-line'],
    ['!!!', [], 'role'],
  ])('%s → %s', (name, taken, expected) => expect(roleKey(name, taken)).toBe(expected))
})

describe('presets', () => {
  it('writes viewer, editor, admin and blank', () => {
    expect(presetStatements('viewer')).toEqual([allow('view', '*')])
    expect(presetStatements('editor')).toEqual([allow('edit', '*')])
    expect(presetStatements('admin')).toEqual([allow('*', '*')])
    expect(presetStatements('blank')).toEqual([])
  })
})

describe('permission checklist', () => {
  it('ticks and unticks without touching other statements', () => {
    const base = [allow('view', 'report')]
    const on = setPermission(base, 'reports', true)
    expect(hasPermission(on, 'reports')).toBe(true)
    expect(on).toContainEqual(allow('view', 'report'))
    expect(setPermission(on, 'reports', true)).toHaveLength(2) // no duplicate
    expect(setPermission(on, 'reports', false)).toEqual(base)
  })
  it('is unchecked by default', () => expect(hasPermission([], 'reports')).toBe(false))
})

describe('grid cells', () => {
  it('reads the raw state', () => {
    const s = [allow('edit', 'report'), deny('delete', 'report')]
    expect(cellState(s, 'report', 'edit')).toBe('allow')
    expect(cellState(s, 'report', 'delete')).toBe('deny')
    expect(cellState(s, 'report', 'view')).toBe('none')
  })
  it('sets a cell, replacing rather than duplicating', () => {
    let s = setCellState([], 'report', 'edit', 'allow')
    s = setCellState(s, 'report', 'edit', 'deny')
    expect(s).toEqual([deny('edit', 'report')])
    expect(setCellState(s, 'report', 'edit', 'none')).toEqual([])
  })
  it('leaves record statements and other cells alone', () => {
    const s = [allow('view', 'report/42'), allow('view', 'report')]
    expect(setCellState(s, 'report', 'view', 'none')).toEqual([allow('view', 'report/42')])
  })
  it.each([
    ['none', true, 'allow'],
    ['allow', true, 'deny'],
    ['deny', true, 'none'],
    ['none', false, 'allow'],
    ['allow', false, 'none'],
    ['deny', false, 'none'],
  ] as const)('cycles %s (deny %s) → %s', (state, allowDeny, expected) => {
    expect(nextCellState(state, allowDeny)).toBe(expected)
  })
  it('shows implied allows greyed: edit ticks view', () => {
    const s = [allow('edit', 'report')]
    expect(cellView(s, 'report', 'edit', evaluator)).toEqual({ state: 'allow', implied: false })
    expect(cellView(s, 'report', 'view', evaluator)).toMatchObject({ state: 'allow', implied: true })
    expect(cellView(s, 'report', 'delete', evaluator)).toEqual({ state: 'none', implied: false })
  })
  it('shows a deny flowing up: deny view blocks edit', () => {
    const s = [deny('view', 'report')]
    expect(cellView(s, 'report', 'edit', evaluator)).toMatchObject({ state: 'deny', implied: true })
  })
  it('shows what a permission grants, and which', () => {
    expect(cellView([permission('reports')], 'report', 'view', evaluator)).toMatchObject({
      state: 'allow',
      implied: true,
      via: 'reports',
    })
  })
  it('shows a wildcard preset as implied', () => {
    expect(cellView(presetStatements('viewer'), 'report', 'view', evaluator)).toMatchObject({
      state: 'allow',
      implied: true,
    })
  })
})

describe('records', () => {
  it('lists statements naming one record of the type', () => {
    const s = [
      allow('view', 'report'),
      allow('view', 'report/42'),
      deny('edit', 'report/57'),
      allow('view', 'invoice/1'),
      allow('view', 'report/*'),
    ]
    expect(recordStatements(s, 'report').map(recordId)).toEqual(['42', '57'])
  })
})
