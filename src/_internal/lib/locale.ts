import { STORAGE_KEY__LOCALE } from '../constants'

export type Locale = 'en' | 'nl'

function readStoredLocale(): string | null {
  // Read at import time, so a blocked storage (a sandboxed or third-party frame) must not throw
  // out of every module that imports the kit.
  try {
    return localStorage.getItem(STORAGE_KEY__LOCALE)
  } catch {
    return null
  }
}

export const locale: Locale = readStoredLocale() === 'nl' ? 'nl' : 'en'

export function forLocale<T>(translations: Record<Locale, T>): T {
  return translations[locale]
}

export function setLocale(next: Locale): void {
  localStorage.setItem(STORAGE_KEY__LOCALE, next)
  window.location.reload()
}
