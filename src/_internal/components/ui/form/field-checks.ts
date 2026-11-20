import { kitMessages } from '@internal/lib'

/**
 * RFC 0151 §4.4 — the built-in format checks of the `email`, `tel` and `url` field types. Each
 * runs in linear time on what a person types or pastes (web.md, "Regular expressions on user
 * input"): no two quantified parts can match the same characters, and the length is capped first.
 */

// Labels can't contain a dot or an @, so there is one way to match.
const EMAIL = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/
// One character class, one quantifier.
const TEL = /^\+?[0-9 ()-]+$/

export function isEmail(value: string): boolean {
  return value.length <= 254 && EMAIL.test(value)
}

export function isTel(value: string): boolean {
  if (value.length > 32 || !TEL.test(value)) return false
  const digits = value.replace(/\D/g, '').length
  return digits >= 6 && digits <= 15
}

export function isWebUrl(value: string): boolean {
  if (value.length > 2048) return false
  try {
    const url = new URL(value)
    return (url.protocol === 'https:' || url.protocol === 'http:') && url.hostname.includes('.')
  } catch {
    return false
  }
}

/** The built-in check for a field type, or '' when the value passes (or the type has none). */
export function formatError(type: string | undefined, value: unknown): string {
  if (typeof value !== 'string' || value === '') return ''
  const text = value.trim()
  if (type === 'email' && !isEmail(text)) return kitMessages().form.invalidEmail
  if (type === 'tel' && !isTel(text)) return kitMessages().form.invalidTel
  if (type === 'url' && !isWebUrl(text)) return kitMessages().form.invalidUrl
  return ''
}

/** `'09:30'` → a Date today at that time; anything else → null. */
export function timeToDate(value: unknown): Date | null {
  if (typeof value !== 'string') return null
  const match = /^(\d{1,2}):(\d{2})$/.exec(value)
  if (!match) return null
  const date = new Date()
  date.setHours(Number(match[1]), Number(match[2]), 0, 0)
  return date
}

export function dateToTime(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

/** The fraction digits a currency is written with (JPY 0, EUR 2, KWD 3). */
export function currencyDigits(currency: string): number {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2
  } catch {
    return 2
  }
}

export function formatCurrency(value: number, currency: string, locale?: string): string {
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(value)
  } catch {
    return `${currency} ${value}`
  }
}

/** The currency's symbol in the reader's locale (`€`, `US$`, `CHF`). */
export function currencySymbol(currency: string, locale?: string): string {
  try {
    const parts = new Intl.NumberFormat(locale, { style: 'currency', currency }).formatToParts(0)
    return parts.find((part) => part.type === 'currency')?.value ?? currency
  } catch {
    return currency
  }
}
