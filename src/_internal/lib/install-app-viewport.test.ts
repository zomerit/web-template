import { describe, expect, it } from 'vitest'
import { lockViewportContent } from './install-app-viewport'

describe('lockViewportContent', () => {
  it('adds the zoom lock and keeps the existing keys', () => {
    expect(lockViewportContent('width=device-width, initial-scale=1.0, viewport-fit=cover')).toBe(
      'width=device-width, initial-scale=1.0, viewport-fit=cover, maximum-scale=1, user-scalable=no'
    )
  })

  it('overrides a looser value rather than duplicating the key', () => {
    expect(lockViewportContent('width=device-width,maximum-scale=5,user-scalable=yes')).toBe(
      'width=device-width, maximum-scale=1, user-scalable=no'
    )
  })
})
