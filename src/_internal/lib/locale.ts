import { STORAGE_KEY__LOCALE } from '../constants'

export type Locale = 'en' | 'nl'

const stored = localStorage.getItem(STORAGE_KEY__LOCALE)
export const locale: Locale = stored === 'nl' ? 'nl' : 'en'

export function forLocale<T>(translations: Record<Locale, T>): T {
  return translations[locale]
}

export function setLocale(next: Locale): void {
  localStorage.setItem(STORAGE_KEY__LOCALE, next)
  window.location.reload()
}
