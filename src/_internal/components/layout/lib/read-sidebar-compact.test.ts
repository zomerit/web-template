import { describe, expect, it } from 'vitest'
import { readSidebarCompact } from './read-sidebar-compact'

describe('readSidebarCompact', () => {
  const set = (value: string | null) => {
    if (value === null) document.documentElement.style.removeProperty('--nav-sidebar-compact')
    else document.documentElement.style.setProperty('--nav-sidebar-compact', value)
  }

  it('defaults to drawer when the token is unset', () => {
    set(null)
    expect(readSidebarCompact()).toBe('drawer')
  })

  it('reads screen from the token', () => {
    set('screen')
    expect(readSidebarCompact()).toBe('screen')
    set(null)
  })

  it('tolerates surrounding whitespace', () => {
    set('  screen  ')
    expect(readSidebarCompact()).toBe('screen')
    set(null)
  })

  it('falls back to drawer for an unknown value', () => {
    set('fullscreen')
    expect(readSidebarCompact()).toBe('drawer')
    set(null)
  })
})
