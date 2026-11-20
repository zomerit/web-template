import { describe, expect, it } from 'vitest'
import {
  currencyDigits,
  dateToTime,
  formatCurrency,
  formatError,
  isEmail,
  isTel,
  isWebUrl,
  timeToDate,
} from './field-checks'

describe('format checks (RFC 0151 §4.4)', () => {
  it('email', () => {
    expect(isEmail('ada@example.com')).toBe(true)
    expect(isEmail('ada@mail.example.co.uk')).toBe(true)
    expect(isEmail('ada@example')).toBe(false)
    expect(isEmail('ada example.com')).toBe(false)
    expect(isEmail(`${'a'.repeat(250)}@x.io`)).toBe(false)
  })

  it('email stays linear on a long hostile paste', () => {
    const start = performance.now()
    isEmail(`a@${'.'.repeat(100_000)}`)
    isEmail(`${'a@'.repeat(50_000)}`)
    expect(performance.now() - start).toBeLessThan(200)
  })

  it('tel', () => {
    expect(isTel('+31 (0)20 123 4567')).toBe(true)
    expect(isTel('020-1234567')).toBe(true)
    expect(isTel('12345')).toBe(false)
    expect(isTel('call me')).toBe(false)
    expect(isTel('+1234567890123456')).toBe(false)
  })

  it('url', () => {
    expect(isWebUrl('https://example.com/a?b=1')).toBe(true)
    expect(isWebUrl('http://shop.example.nl')).toBe(true)
    expect(isWebUrl('example.com')).toBe(false)
    expect(isWebUrl('javascript:alert(1)')).toBe(false)
    expect(isWebUrl('https://localhost')).toBe(false)
  })

  it('formatError names the problem only for its own type, and only once something is typed', () => {
    expect(formatError('email', 'nope')).toMatch(/email address/)
    expect(formatError('email', '')).toBe('')
    expect(formatError('text', 'nope')).toBe('')
    expect(formatError('url', 'https://ok.example')).toBe('')
  })
})

describe('time and currency', () => {
  it('round-trips HH:mm', () => {
    expect(dateToTime(timeToDate('09:05')!)).toBe('09:05')
    expect(timeToDate('9am')).toBeNull()
    expect(timeToDate(undefined)).toBeNull()
  })

  it('knows each currency’s digits and formats by Intl', () => {
    expect(currencyDigits('EUR')).toBe(2)
    expect(currencyDigits('JPY')).toBe(0)
    expect(formatCurrency(1234.5, 'EUR', 'en')).toBe('€1,234.50')
    expect(formatCurrency(1234.5, 'EUR', 'nl')).toMatch(/1\.234,50/)
  })
})
