import { STORAGE_KEY__LOCALE } from '../constants'

/**
 * A BCP 47 language tag — `en`, `nl`, `de`, `pt-BR`. Open since RFC 0151 §4.1: any language an
 * app translates into. Dates and numbers already go through `Intl` with it.
 */
export type Locale = string

const TAG = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8}){0,3}$/

function readStoredLocale(): string | null {
  // Read at import time, so a blocked storage (a sandboxed or third-party frame) must not throw
  // out of every module that imports the kit.
  try {
    return localStorage.getItem(STORAGE_KEY__LOCALE)
  } catch {
    return null
  }
}

/** Reads a stored tag; anything that isn't one is English. */
export function parseLocale(stored: string | null | undefined): Locale {
  return stored && TAG.test(stored) ? stored : 'en'
}

/**
 * `?lang=ar` on any address switches the app's language and remembers it — a link that opens the
 * app in a language, and how a right-to-left layout is tried (RFC 0151 §4.1).
 */
function readLocaleParam(): string | null {
  try {
    const tag = new URLSearchParams(window.location.search).get('lang')
    if (!tag || !TAG.test(tag)) return null
    localStorage.setItem(STORAGE_KEY__LOCALE, tag)
    return tag
  } catch {
    return null
  }
}

export const locale: Locale = parseLocale(readLocaleParam() ?? readStoredLocale())

/**
 * The value for a locale: its own, else its language's (`nl-BE` → `nl`), else English. `en` is
 * required; every other language is optional, so a half-translated app still runs.
 */
export function pickLocale<T>(translations: { en: T } & Partial<Record<string, T>>, tag: Locale): T {
  const language = tag.split('-')[0].toLowerCase()
  return translations[tag] ?? translations[language] ?? translations.en
}

export function forLocale<T>(translations: { en: T } & Partial<Record<string, T>>): T {
  return pickLocale(translations, locale)
}

export type Direction = 'ltr' | 'rtl'

/** Languages written right to left (RFC 0151 §4.1). A project can force either with `<html dir>`. */
const RTL_LANGUAGES = new Set(['ar', 'he', 'fa', 'ur'])

export function directionOf(tag: Locale): Direction {
  return RTL_LANGUAGES.has(tag.split('-')[0].toLowerCase()) ? 'rtl' : 'ltr'
}

/** The app's writing direction. Fixed for the page's life: changing the language reloads it. */
export function useDirection(): Direction {
  return directionOf(locale)
}

/** Puts the locale's language and direction on `<html>` — `bootstrap` does it before the first render. */
export function applyDocumentLocale(tag: Locale = locale): void {
  if (typeof document === 'undefined') return
  document.documentElement.lang = tag
  document.documentElement.dir = directionOf(tag)
}

export function setLocale(next: Locale): void {
  localStorage.setItem(STORAGE_KEY__LOCALE, next)
  applyDocumentLocale(next)
  window.location.reload()
}
