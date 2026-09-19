import { beforeEach, describe, expect, it } from 'vitest'
import { setThemeColorMeta } from './status-bar-color'

describe('setThemeColorMeta', () => {
  beforeEach(() => {
    document.head.innerHTML = ''
  })

  it('adds the meta when the app has none', () => {
    setThemeColorMeta('#0e6f51')
    expect(document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.content).toBe('#0e6f51')
  })

  it('updates the existing meta rather than adding a second one', () => {
    document.head.innerHTML = '<meta name="theme-color" content="#ffffff">'
    setThemeColorMeta('#18181b')
    const metas = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
    expect(metas).toHaveLength(1)
    expect(metas[0].content).toBe('#18181b')
  })

  it('leaves a media-scoped theme-color alone', () => {
    document.head.innerHTML = '<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#000000">'
    setThemeColorMeta('#ffffff')
    expect(document.querySelector<HTMLMetaElement>('meta[name="theme-color"][media]')?.content).toBe('#000000')
    expect(document.querySelector<HTMLMetaElement>('meta[name="theme-color"]:not([media])')?.content).toBe('#ffffff')
  })
})
