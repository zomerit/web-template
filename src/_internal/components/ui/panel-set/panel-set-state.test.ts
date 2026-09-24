import { describe, expect, it } from 'vitest'
import { reachableIds, resolveActive, stepAfter, stepBefore } from './panel-set-state'
import type { PanelDef } from './types'

function panels(...defs: Array<Partial<PanelDef> & { id: string }>): PanelDef[] {
  return defs.map((d, index) => ({ title: d.id, body: null, index, ...d }))
}

const five = panels({ id: 'a' }, { id: 'b' }, { id: 'c', disabled: true }, { id: 'd' }, { id: 'e' })

describe('reachableIds', () => {
  it('returns every enabled panel when not linear', () => {
    expect(reachableIds(five, [], false)).toEqual(['a', 'b', 'd', 'e'])
  })

  it('stops at the first unfinished step when linear', () => {
    expect(reachableIds(five, [], true)).toEqual(['a'])
    expect(reachableIds(five, ['a'], true)).toEqual(['a', 'b'])
  })

  it('skips disabled steps instead of blocking on them', () => {
    expect(reachableIds(five, ['a', 'b'], true)).toEqual(['a', 'b', 'd'])
  })

  it('counts status "complete" as done', () => {
    const list = panels({ id: 'a', status: 'complete' }, { id: 'b', status: 'complete' }, { id: 'c' })
    expect(reachableIds(list, [], true)).toEqual(['a', 'b', 'c'])
  })
})

describe('resolveActive', () => {
  const base = { panels: five, defaultValue: undefined, linear: false }

  it('uses a reachable request, explicitly', () => {
    expect(resolveActive({ ...base, requested: 'd', reachable: ['a', 'b', 'd'] })).toEqual({
      active: 'd',
      explicit: true,
    })
  })

  it('lands a linear link past progress on the first unfinished step', () => {
    expect(resolveActive({ ...base, linear: true, requested: 'e', reachable: ['a', 'b'] })).toEqual({
      active: 'b',
      explicit: true,
    })
  })

  it('ignores an unknown or disabled request even when linear', () => {
    expect(resolveActive({ ...base, linear: true, requested: 'c', reachable: ['a'] })).toEqual({
      active: 'a',
      explicit: false,
    })
    expect(resolveActive({ ...base, requested: 'nope', reachable: ['a', 'b'] })).toEqual({
      active: 'a',
      explicit: false,
    })
  })

  it('falls back to defaultValue, then the first reachable panel', () => {
    expect(resolveActive({ ...base, defaultValue: 'b', requested: null, reachable: ['a', 'b'] })).toEqual({
      active: 'b',
      explicit: false,
    })
    expect(resolveActive({ ...base, defaultValue: 'c', requested: null, reachable: ['a', 'b'] })).toEqual({
      active: 'a',
      explicit: false,
    })
  })

  it('returns null when nothing is selectable', () => {
    expect(resolveActive({ ...base, panels: [], requested: null, reachable: [] })).toEqual({
      active: null,
      explicit: false,
    })
  })
})

describe('stepAfter / stepBefore', () => {
  it('skip disabled panels', () => {
    expect(stepAfter(five, 'b')).toBe('d')
    expect(stepBefore(five, 'd')).toBe('b')
  })

  it('return null at the ends or for an unknown id', () => {
    expect(stepAfter(five, 'e')).toBeNull()
    expect(stepBefore(five, 'a')).toBeNull()
    expect(stepAfter(five, 'zz')).toBeNull()
  })
})
