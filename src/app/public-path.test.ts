import { describe, expect, it } from 'vitest'
import { isPublicPath } from './public-path'

describe('isPublicPath', () => {
  it('matches /public and everything under it', () => {
    expect(isPublicPath('/public')).toBe(true)
    expect(isPublicPath('/public/')).toBe(true)
    expect(isPublicPath('/public/quotes/abc')).toBe(true)
  })

  it('leaves the signed-in app alone', () => {
    expect(isPublicPath('/')).toBe(false)
    expect(isPublicPath('/publications')).toBe(false)
    expect(isPublicPath('/settings/public')).toBe(false)
  })
})
