import { afterEach, describe, expect, it } from 'vitest'
import { applyDocumentLocale, directionOf } from './locale'

describe('direction (RFC 0151 §4.1)', () => {
  afterEach(() => applyDocumentLocale('en'))

  it('reads right to left for Arabic, Hebrew, Persian and Urdu, by language', () => {
    for (const tag of ['ar', 'he', 'fa', 'ur', 'ar-EG', 'HE']) expect(directionOf(tag)).toBe('rtl')
    for (const tag of ['en', 'nl', 'de', 'tr', 'arn']) expect(directionOf(tag)).toBe('ltr')
  })

  it('puts the language and its direction on <html>', () => {
    applyDocumentLocale('ar')
    expect(document.documentElement.lang).toBe('ar')
    expect(document.documentElement.dir).toBe('rtl')
    applyDocumentLocale('nl')
    expect(document.documentElement.dir).toBe('ltr')
  })
})
