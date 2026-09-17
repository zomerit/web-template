import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPoller, pollInterval } from './create-poller'

/** jsdom's `visibilityState` is read-only, so stub the getter the poller reads. */
function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
  document.dispatchEvent(new Event('visibilitychange'))
}

const SCHEDULE = [
  { after: 0, every: 1_000 },
  { after: 10_000, every: 5_000 },
]

describe('pollInterval', () => {
  it('takes the last stage whose start has passed', () => {
    expect(pollInterval(SCHEDULE, 0)).toBe(1_000)
    expect(pollInterval(SCHEDULE, 9_999)).toBe(1_000)
    expect(pollInterval(SCHEDULE, 10_000)).toBe(5_000)
    expect(pollInterval(SCHEDULE, 60_000)).toBe(5_000)
  })

  it('treats a plain number as one fixed stage', () => {
    expect(pollInterval(2_000, 0)).toBe(2_000)
    expect(pollInterval(2_000, 999_999)).toBe(2_000)
  })
})

describe('createPoller', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    setVisibility('visible')
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('polls immediately, then on the schedule', async () => {
    const tick = vi.fn()
    const poller = createPoller({ tick, schedule: SCHEDULE })
    poller.start()

    await vi.advanceTimersByTimeAsync(0)
    expect(tick).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(1_000)
    expect(tick).toHaveBeenCalledTimes(2)

    poller.stop()
  })

  it('skips the first poll when asked', async () => {
    const tick = vi.fn()
    const poller = createPoller({ tick, schedule: SCHEDULE, immediate: false })
    poller.start()

    await vi.advanceTimersByTimeAsync(0)
    expect(tick).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1_000)
    expect(tick).toHaveBeenCalledTimes(1)

    poller.stop()
  })

  it('backs off as the wait grows', async () => {
    const tick = vi.fn()
    const poller = createPoller({ tick, schedule: SCHEDULE })
    poller.start()

    // 10s of the fast stage: the immediate poll plus one per second.
    await vi.advanceTimersByTimeAsync(10_000)
    expect(tick).toHaveBeenCalledTimes(11)

    // Now on the slow stage — another 10s buys only two more.
    await vi.advanceTimersByTimeAsync(10_000)
    expect(tick).toHaveBeenCalledTimes(13)

    poller.stop()
  })

  it('winds the backoff back when a tick reports progress', async () => {
    let outcome: 'progress' | void = undefined
    const tick = vi.fn(() => outcome)
    const poller = createPoller({ tick, schedule: SCHEDULE })
    poller.start()

    await vi.advanceTimersByTimeAsync(15_000)
    const backedOff = tick.mock.calls.length

    // The next tick reports movement, so the loop returns to one poll a second.
    outcome = 'progress'
    await vi.advanceTimersByTimeAsync(5_000)
    outcome = undefined
    const afterProgress = tick.mock.calls.length

    await vi.advanceTimersByTimeAsync(3_000)
    expect(tick.mock.calls.length - afterProgress).toBe(3)
    expect(afterProgress).toBeGreaterThan(backedOff)

    poller.stop()
  })

  it('stops for good when a tick says so', async () => {
    const tick = vi.fn(() => 'stop' as const)
    const poller = createPoller({ tick, schedule: SCHEDULE })
    poller.start()

    await vi.advanceTimersByTimeAsync(30_000)
    expect(tick).toHaveBeenCalledTimes(1)
  })

  it('never overlaps ticks, however slow the response', async () => {
    let inFlight = 0
    let overlapped = false
    const tick = vi.fn(async () => {
      inFlight += 1
      if (inFlight > 1) overlapped = true
      await new Promise((resolve) => setTimeout(resolve, 4_000))
      inFlight -= 1
    })
    const poller = createPoller({ tick, schedule: SCHEDULE })
    poller.start()

    await vi.advanceTimersByTimeAsync(20_000)
    expect(overlapped).toBe(false)
    // 20s of 4s responses plus a 1s gap after each: four ticks, not twenty.
    expect(tick).toHaveBeenCalledTimes(4)

    poller.stop()
  })

  it('pauses while the tab is hidden and polls again on return', async () => {
    const tick = vi.fn()
    const poller = createPoller({ tick, schedule: SCHEDULE })
    poller.start()

    await vi.advanceTimersByTimeAsync(0)
    expect(tick).toHaveBeenCalledTimes(1)

    setVisibility('hidden')
    await vi.advanceTimersByTimeAsync(60_000)
    expect(tick).toHaveBeenCalledTimes(1)

    setVisibility('visible')
    await vi.advanceTimersByTimeAsync(0)
    expect(tick).toHaveBeenCalledTimes(2)

    poller.stop()
  })

  it('stops listening for the tab once stopped', async () => {
    const tick = vi.fn()
    const poller = createPoller({ tick, schedule: SCHEDULE })
    poller.start()
    await vi.advanceTimersByTimeAsync(0)

    setVisibility('hidden')
    await vi.advanceTimersByTimeAsync(2_000)
    poller.stop()

    setVisibility('visible')
    await vi.advanceTimersByTimeAsync(10_000)
    expect(tick).toHaveBeenCalledTimes(1)
  })
  it('keeps polling after a tick throws', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const tick = vi.fn().mockRejectedValueOnce(new Error('network')).mockResolvedValue(undefined)
    const poller = createPoller({ tick, schedule: SCHEDULE })
    poller.start()

    await vi.advanceTimersByTimeAsync(0)
    expect(tick).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(1_000)
    expect(tick).toHaveBeenCalledTimes(2)

    poller.stop()
    error.mockRestore()
  })

  it('does not resume an old loop when restarted while a tick is in flight', async () => {
    let finishFirst: () => void = () => {}
    const tick = vi
      .fn()
      .mockImplementationOnce(() => new Promise<void>((resolve) => (finishFirst = resolve)))
      .mockResolvedValue(undefined)
    const poller = createPoller({ tick, schedule: SCHEDULE })
    poller.start()
    await vi.advanceTimersByTimeAsync(0)

    poller.stop()
    poller.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(tick).toHaveBeenCalledTimes(2)

    finishFirst()
    await vi.advanceTimersByTimeAsync(1_000)
    // One loop: the restarted one's next tick, not an extra one from the first run.
    expect(tick).toHaveBeenCalledTimes(3)

    poller.stop()
  })
})
