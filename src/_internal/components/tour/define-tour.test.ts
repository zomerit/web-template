import { describe, expect, it } from 'vitest'
import { defineTour, validateTour } from './define-tour'
import type { Tour } from './tour-types'

function tour(overrides: Partial<Tour> = {}): Tour {
  return {
    id: 'users-page',
    title: 'People and roles',
    trigger: 'link',
    desktop: [
      { id: 'open', target: 'nav:/explorer', after: { navigate: '/explorer/users' }, title: 'Users' },
      { id: 'roles', target: 'panel:roles', after: 'click', title: 'Roles' },
    ],
    mobile: [{ id: 'menu', target: 'nav-drawer', after: 'click', title: 'Menu' }],
    ...overrides,
  }
}

function problemsOf(t: Tour): string {
  return validateTour(t).join('\n')
}

describe('validateTour', () => {
  it('accepts a good tour', () => {
    expect(validateTour(tour())).toEqual([])
    expect(validateTour(tour({ mobile: false, trigger: { firstRun: { since: '2026-10-20' } }, version: 2 }))).toEqual(
      []
    )
    expect(validateTour(tour({ trigger: { announce: { from: '2026-10-20', until: '2026-11-20' } } }))).toEqual([])
  })

  it('rejects a tour id that is not kebab-case or too long', () => {
    expect(problemsOf(tour({ id: 'Users_Page' }))).toMatch(/tour id "Users_Page" must be kebab-case/)
    expect(problemsOf(tour({ id: 'a'.repeat(65) }))).toMatch(/must be kebab-case, at most 64/)
  })

  it('rejects a bad step id, naming the version', () => {
    const t = tour({ desktop: [{ id: 'Open Users', title: 'x' }] })
    expect(problemsOf(t)).toMatch(/desktop version: step id "Open Users" must be kebab-case/)
  })

  it('rejects a step id used twice in one version', () => {
    const t = tour({
      mobile: [
        { id: 'a', title: 'x' },
        { id: 'a', title: 'y' },
      ],
    })
    expect(problemsOf(t)).toMatch(/mobile version: step id "a" is used twice/)
  })

  it('allows the same step id in both versions', () => {
    const t = tour({ desktop: [{ id: 'a', title: 'x' }], mobile: [{ id: 'a', title: 'x' }] })
    expect(validateTour(t)).toEqual([])
  })

  it('needs steps in desktop, and in mobile unless it is false', () => {
    expect(problemsOf(tour({ desktop: [] }))).toMatch(/desktop version: needs at least one step/)
    expect(problemsOf(tour({ mobile: [] }))).toMatch(/mobile version: needs at least one step/)
  })

  it('keeps routes inside the app', () => {
    const bad = (navigate: string) =>
      problemsOf(tour({ desktop: [{ id: 's', title: 'x', after: { navigate: navigate as '/x' } }] }))
    expect(bad('explorer')).toMatch(/step "s": after.navigate must start with "\/" or "\?"/)
    expect(bad('//evil.example')).toMatch(/must stay inside the app/)
    expect(bad('/go?to=https://evil.example')).toMatch(/must stay inside the app/)
    expect(problemsOf(tour({ desktop: [{ id: 's', title: 'x', before: { navigate: 'plan' as '/x' } }] }))).toMatch(
      /step "s": before.navigate must start/
    )
    expect(validateTour(tour({ desktop: [{ id: 's', title: 'x', after: { navigate: '?panel=roles' } }] }))).toEqual([])
  })

  it('needs non-empty anchors', () => {
    expect(problemsOf(tour({ desktop: [{ id: 's', title: 'x', target: ' ' }] }))).toMatch(
      /step "s": target must be a non-empty anchor/
    )
    expect(problemsOf(tour({ desktop: [{ id: 's', title: 'x', before: { click: '' } }] }))).toMatch(
      /step "s": before.click must be a non-empty anchor/
    )
  })

  it("needs a target for after: 'click'", () => {
    expect(problemsOf(tour({ desktop: [{ id: 's', title: 'x', after: 'click' }] }))).toMatch(
      /step "s": after 'click' needs a target/
    )
  })

  it('needs a target for optional', () => {
    expect(problemsOf(tour({ desktop: [{ id: 's', title: 'x', optional: true }] }))).toMatch(
      /step "s": optional needs a target/
    )
  })

  it('needs a title on the tour and each step', () => {
    expect(problemsOf(tour({ title: '' }))).toMatch(/the tour needs a title/)
    expect(problemsOf(tour({ desktop: [{ id: 's', title: '' }] }))).toMatch(/step "s": needs a title/)
  })

  it('checks trigger dates', () => {
    expect(problemsOf(tour({ trigger: { firstRun: { since: 'soon' } } }))).toMatch(
      /firstRun.since "soon" is not a date/
    )
    expect(problemsOf(tour({ trigger: { announce: { from: 'x' } } }))).toMatch(/announce.from "x" is not a date/)
    expect(problemsOf(tour({ trigger: { announce: { from: '2026-10-20', until: '2026-10-01' } } }))).toMatch(
      /announce.until must be after announce.from/
    )
  })

  it('checks the version range', () => {
    expect(problemsOf(tour({ version: 0 }))).toMatch(/version must be an integer from 1 to 1000/)
    expect(problemsOf(tour({ version: 1.5 }))).toMatch(/version must be an integer/)
  })
})

describe('defineTour', () => {
  it('returns a good tour unchanged', () => {
    const t = tour()
    expect(defineTour(t)).toBe(t)
  })

  it('throws in development for a bad tour', () => {
    expect(() => defineTour(tour({ id: 'Bad' }))).toThrow(/Tour "Bad": tour id "Bad" must be kebab-case/)
  })
})
