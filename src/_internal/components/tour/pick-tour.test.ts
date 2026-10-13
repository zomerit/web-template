import { describe, expect, it } from 'vitest'
import { pickAutomaticTour } from './pick-tour'
import type { Tour, TourProgress } from './tour-types'

const steps = [{ id: 'one', title: 'One' }]
const firstRun: Tour = {
  id: 'first',
  title: 'First',
  trigger: { firstRun: { since: '2026-10-20' } },
  desktop: steps,
  mobile: steps,
}
const offer: Tour = {
  id: 'feature',
  title: 'Feature',
  trigger: { announce: { from: '2026-11-01' } },
  desktop: steps,
  mobile: false,
}
const older: Tour = { ...offer, id: 'older', trigger: { announce: { from: '2026-10-25', until: '2026-12-31' } } }
const now = Date.parse('2026-11-05')
const seen = (tourId: string, version = 1): TourProgress => ({
  tourId,
  version,
  status: 'completed',
  step: 'one',
  variant: 'desktop',
  updatedAt: '2026-11-01',
})

describe('pickAutomaticTour', () => {
  it('first run: for someone who started on or after `since`, with no record', () => {
    expect(pickAutomaticTour([firstRun], [], { userSince: '2026-10-21', now, variant: 'desktop' })).toEqual({
      kind: 'first-run',
      tour: firstRun,
    })
  })

  it('first run: not for people already using the app on the day it shipped', () => {
    expect(pickAutomaticTour([firstRun], [], { userSince: '2026-01-01', now, variant: 'desktop' })).toBeNull()
  })

  it('first run: everyone without a record, when userSince is unknown', () => {
    expect(pickAutomaticTour([firstRun], [], { now, variant: 'desktop' })?.kind).toBe('first-run')
  })

  it('first run: not again once recorded, unless the version went up', () => {
    const opts = { userSince: '2026-10-21', now, variant: 'desktop' as const }
    expect(pickAutomaticTour([firstRun], [seen('first')], opts)).toBeNull()
    expect(pickAutomaticTour([{ ...firstRun, version: 2 }], [seen('first')], opts)?.kind).toBe('first-run')
  })

  it('offer: the oldest live announcement, to people who were here before it', () => {
    expect(pickAutomaticTour([offer, older], [], { userSince: '2026-01-01', now, variant: 'desktop' })).toEqual({
      kind: 'offer',
      tour: older,
    })
  })

  it('offer: not to newcomers, not once recorded, not outside its window', () => {
    expect(pickAutomaticTour([offer], [], { userSince: '2026-11-02', now, variant: 'desktop' })).toBeNull()
    expect(
      pickAutomaticTour([offer], [seen('feature')], { userSince: '2026-01-01', now, variant: 'desktop' })
    ).toBeNull()
    expect(
      pickAutomaticTour([offer], [], { userSince: '2026-01-01', now: Date.parse('2026-12-15'), variant: 'desktop' })
    ).toBeNull()
    expect(
      pickAutomaticTour([offer], [], { userSince: '2026-01-01', now: Date.parse('2026-10-01'), variant: 'desktop' })
    ).toBeNull()
  })

  it('a tour with no phone version is not picked on a phone', () => {
    expect(pickAutomaticTour([offer], [], { userSince: '2026-01-01', now, variant: 'mobile' })).toBeNull()
  })

  it('a first run wins over an offer', () => {
    expect(pickAutomaticTour([offer, firstRun], [], { now, variant: 'desktop' })?.kind).toBe('first-run')
  })
})
