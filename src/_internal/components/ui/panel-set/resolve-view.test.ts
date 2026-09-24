import { memo } from 'react'
import { describe, expect, it } from 'vitest'
import { resolveView } from './resolve-view'

describe('resolveView', () => {
  it('returns a plain value at every breakpoint', () => {
    expect(resolveView('tabs', 'initial')).toBe('tabs')
    expect(resolveView('tabs', 'xl')).toBe('tabs')
  })

  it('is mobile-first', () => {
    const view = { initial: 'accordion', md: 'tabs' }
    expect(resolveView(view, 'initial')).toBe('accordion')
    expect(resolveView(view, 'sm')).toBe('accordion')
    expect(resolveView(view, 'md')).toBe('tabs')
    expect(resolveView(view, 'xl')).toBe('tabs')
  })

  it('uses the first defined value below the first defined key', () => {
    expect(resolveView({ md: 'tabs', lg: 'document' }, 'initial')).toBe('tabs')
    expect(resolveView({ md: 'tabs', lg: 'document' }, 'lg')).toBe('document')
  })

  it('treats a memo() component as a value, not a breakpoint map', () => {
    const View = memo(() => null)
    expect(resolveView(View, 'md')).toBe(View)
    expect(resolveView({ initial: View }, 'md')).toBe(View)
  })
})
