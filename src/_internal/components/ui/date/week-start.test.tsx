import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DatePicker } from './DatePicker'
import { defaultWeekStart, setDefaultWeekStart, weekStartForLocale } from './week-start'

const hasWeekInfo = typeof (new Intl.Locale('en-US') as { getWeekInfo?: unknown }).getWeekInfo === 'function'

afterEach(() => setDefaultWeekStart(null))

describe('weekStartForLocale', () => {
  it.runIf(hasWeekInfo)('maps Intl day numbering onto date-fns numbering', () => {
    expect(weekStartForLocale('en-US')).toBe(0) // Intl 7 (Sunday) → 0
    expect(weekStartForLocale('en-GB')).toBe(1) // Intl 1 (Monday) → 1
    expect(weekStartForLocale('fa-IR')).toBe(6) // Intl 6 (Saturday) → 6
  })

  it('falls back to Monday for an unparseable locale', () => {
    expect(weekStartForLocale('not a locale')).toBe(1)
  })
})

describe('setDefaultWeekStart', () => {
  it('overrides locale detection and is reversible', () => {
    setDefaultWeekStart(0)
    expect(defaultWeekStart()).toBe(0)
    setDefaultWeekStart(null)
    expect(defaultWeekStart()).toBe(weekStartForLocale(navigator.language))
  })
})

describe('DatePicker week start', () => {
  // Day buttons are named with the host's default locale; Checkup runs with LANG set but empty,
  // which makes ICU fall back to the root locale ("2026 M01 4, Sun") — pin the names to en-US.
  const toLocaleDateString = Date.prototype.toLocaleDateString
  beforeEach(() => {
    vi.spyOn(Date.prototype, 'toLocaleDateString').mockImplementation(function (this: Date, _locales, options) {
      return toLocaleDateString.call(this, 'en-US', options)
    })
  })
  afterEach(() => vi.restoreAllMocks())

  // The first day button in the month grid — its accessible name is the full date, weekday first.
  const firstDay = () => screen.getAllByRole('button', { name: /, \d{4}$/ })[0].getAttribute('aria-label')

  it('lays out the header row from the app-wide default', () => {
    setDefaultWeekStart(0)
    render(<DatePicker defaultMonth={new Date(2026, 0, 1)} />)
    expect(firstDay()).toMatch(/^Sunday/)
  })

  it('lets the weekStartsOn prop win over the default', () => {
    setDefaultWeekStart(0)
    render(<DatePicker defaultMonth={new Date(2026, 0, 1)} weekStartsOn={6} />)
    expect(firstDay()).toMatch(/^Saturday/)
  })
})
