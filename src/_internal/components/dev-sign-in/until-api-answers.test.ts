import { describe, expect, it } from 'vitest'
import { API_WAIT_MS, devSignInUnreachableMessage, untilApiAnswers } from './until-api-answers'

type Outcome = { kind: 'ok' } | { kind: 'failed'; unreachable: boolean; message: string }

const down: Outcome = { kind: 'failed', unreachable: true, message: 'ECONNREFUSED' }
const refused: Outcome = { kind: 'failed', unreachable: false, message: '404' }
const ok: Outcome = { kind: 'ok' }

/** A clock that moves only when slept on, so the tests never wait. */
function fakeClock() {
  let t = 0
  return { now: () => t, sleep: async (ms: number) => void (t += ms) }
}

function sequence(...outcomes: Outcome[]) {
  let calls = 0
  const attempt = async () => outcomes[Math.min(calls++, outcomes.length - 1)]
  return { attempt, calls: () => calls }
}

describe('untilApiAnswers', () => {
  it('returns the first answer without waiting', async () => {
    const s = sequence(ok)
    expect(await untilApiAnswers(s.attempt, fakeClock())).toEqual(ok)
    expect(s.calls()).toBe(1)
  })

  it('waits for an api that is still starting', async () => {
    const s = sequence(down, down, ok)
    expect(await untilApiAnswers(s.attempt, fakeClock())).toEqual(ok)
    expect(s.calls()).toBe(3)
  })

  it('does not retry an api that answered with an error', async () => {
    const s = sequence(refused, ok)
    expect(await untilApiAnswers(s.attempt, fakeClock())).toEqual(refused)
    expect(s.calls()).toBe(1)
  })

  it('gives up once the wait is over', async () => {
    const clock = fakeClock()
    const s = sequence(down)
    expect(await untilApiAnswers(s.attempt, clock)).toEqual(down)
    expect(clock.now()).toBeGreaterThanOrEqual(API_WAIT_MS)
    expect(clock.now()).toBeLessThan(API_WAIT_MS + 2_000)
  })
})

describe('devSignInUnreachableMessage', () => {
  it('never asks someone in the studio preview to run a command', () => {
    expect(devSignInUnreachableMessage(true)).not.toMatch(/npm/)
  })

  it('gives a developer on a laptop the command', () => {
    expect(devSignInUnreachableMessage(false)).toMatch(/npm -w api run dev/)
  })
})
