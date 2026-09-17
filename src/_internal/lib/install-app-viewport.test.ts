import { describe, expect, it } from 'vitest'
import { preventFocusZoomContent } from './install-app-viewport'

describe('preventFocusZoomContent', () => {
  it('adds maximum-scale and keeps the existing keys', () => {
    expect(preventFocusZoomContent('width=device-width, initial-scale=1.0, viewport-fit=cover')).toBe(
      'width=device-width, initial-scale=1.0, viewport-fit=cover, maximum-scale=1'
    )
  })

  // Pinch zoom must stay available (WCAG 1.4.4).
  it('drops user-scalable and overrides a looser maximum-scale', () => {
    expect(preventFocusZoomContent('width=device-width,maximum-scale=5,user-scalable=no')).toBe(
      'width=device-width, maximum-scale=1'
    )
  })
})
