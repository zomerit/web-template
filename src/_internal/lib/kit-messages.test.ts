import { afterEach, describe, expect, it } from 'vitest'
import { kitEn, kitMessages, setKitMessages } from './kit-messages'
import { kitNl } from './kit-messages-nl'
import { parseLocale, pickLocale } from './locale'

afterEach(() => setKitMessages({}))

describe('kitMessages', () => {
  it('speaks English until told otherwise', () => {
    expect(kitMessages().select.noResults).toBe('No results')
    expect(kitMessages().dataTable.page(3)).toBe('Page 3')
  })

  it('merges a partial set deeply; missing keys stay English', () => {
    setKitMessages({ select: { noResults: 'Keine Ergebnisse' } })
    expect(kitMessages().select.noResults).toBe('Keine Ergebnisse')
    expect(kitMessages().select.searchPlaceholder).toBe('Search…')
    expect(kitMessages().common.cancel).toBe('Cancel')
  })

  it('takes functions for numbered strings, so a language picks its word order', () => {
    setKitMessages({ dataTable: { page: (n) => `Seite ${n}` } })
    expect(kitMessages().dataTable.page(2)).toBe('Seite 2')
  })

  it('starts from English on each call, and ignores keys it does not know', () => {
    setKitMessages({ common: { cancel: 'Abbrechen' } })
    setKitMessages({ common: { close: 'Schließen' }, nope: { x: 'y' } } as never)
    expect(kitMessages().common.cancel).toBe('Cancel')
    expect(kitMessages().common.close).toBe('Schließen')
    expect('nope' in kitMessages()).toBe(false)
  })

  it('is read at call time, so a later set reaches code that held the module', () => {
    const read = () => kitMessages().common.retry
    setKitMessages(kitNl)
    expect(read()).toBe('Opnieuw proberen')
  })

  it('ships Dutch complete: every English key has a Dutch value of the same kind', () => {
    const shape = (o: object): string[] =>
      Object.entries(o).flatMap(([k, v]) =>
        typeof v === 'object' && v !== null ? shape(v).map((p) => `${k}.${p}`) : [`${k}:${typeof v}`]
      )
    expect(shape(kitNl)).toEqual(shape(kitEn))
  })
})

describe('locale', () => {
  it('accepts any language tag, and falls back to English for anything else', () => {
    expect(parseLocale('de')).toBe('de')
    expect(parseLocale('pt-BR')).toBe('pt-BR')
    expect(parseLocale('<script>')).toBe('en')
    expect(parseLocale(null)).toBe('en')
  })

  it('picks the tag, then its language, then English', () => {
    const t = { en: 'Hello', nl: 'Hallo', 'pt-BR': 'Olá' }
    expect(pickLocale(t, 'nl')).toBe('Hallo')
    expect(pickLocale(t, 'nl-BE')).toBe('Hallo')
    expect(pickLocale(t, 'pt-BR')).toBe('Olá')
    expect(pickLocale(t, 'de')).toBe('Hello')
  })
})
