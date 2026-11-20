// @vitest-environment node
import path from 'path'
import { describe, expect, it, vi } from 'vitest'
import { loaderTheme } from './loader-theme-plugin'

const appRoot = path.resolve(import.meta.dirname, '../../..')

type Hook = (...args: unknown[]) => unknown

describe('loaderTheme (RFC 0149 §7 gap 4)', () => {
  it('loads the theme script from a hashed file under the base, never inline', () => {
    const plugin = loaderTheme('/studio/', appRoot)
    const tags = (plugin.transformIndexHtml as Hook)() as {
      tag: string
      attrs?: { src?: string }
      children?: unknown
    }[]

    expect(tags).toHaveLength(1)
    expect(tags[0].tag).toBe('script')
    expect(tags[0].children).toBeUndefined()
    expect(tags[0].attrs?.src).toMatch(/^\/studio\/assets\/loader-theme-[0-9a-f]{10}\.js$/)
  })

  it('emits that file with the base filled in', () => {
    const plugin = loaderTheme('/studio/', appRoot)
    const emitFile = vi.fn()
    ;(plugin.generateBundle as Hook).call({ emitFile })

    const [{ fileName, source }] = emitFile.mock.calls[0] as [{ fileName: string; source: string }]
    const src = ((plugin.transformIndexHtml as Hook)() as { attrs: { src: string } }[])[0].attrs.src
    expect(`/studio/${fileName}`).toBe(src)
    expect(source).toContain("var base = '/studio/'")
    expect(source).not.toContain('__BASE_URL__')
  })

  it('names the file after its contents, so another base gets another name', () => {
    const src = (base: string) =>
      ((loaderTheme(base, appRoot).transformIndexHtml as Hook)() as { attrs: { src: string } }[])[0].attrs.src
    expect(src('/').replace(/^\//, '')).not.toBe(src('/studio/').replace(/^\/studio\//, ''))
  })
})
