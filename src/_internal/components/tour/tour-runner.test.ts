import { describe, expect, it } from 'vitest'
import { createTourRunner, type TourEnv, type TourRunState } from './tour-runner'
import type { Tour, TourAnchor, TourRoute, TourStep } from './tour-types'

/** Lets every pending promise chain in the runner run to its next await. */
async function flush() {
  for (let i = 0; i < 20; i++) await Promise.resolve()
}

/** A promise that only settles when the signal aborts — an animation still running. */
function pending(signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => signal.addEventListener('abort', () => resolve(), { once: true }))
}

type FakeOptions = {
  /** Anchors on screen. A function makes presence depend on what has happened. */
  present?: Set<string> | ((anchor: string, calls: string[]) => boolean)
  /** Make `glide` hang until aborted. */
  hangGlide?: boolean
  refuseClicks?: boolean
}

function fakeEnv(opts: FakeOptions = {}) {
  const calls: string[] = []
  const progress: string[] = []
  let route = '/dashboard'
  const elements = new Map<string, Element>()
  const elementFor = (anchor: string) => {
    if (!elements.has(anchor)) elements.set(anchor, { anchor } as unknown as Element)
    return elements.get(anchor)!
  }
  const isPresent = (anchor: string) => {
    const p = opts.present
    if (!p) return true
    return typeof p === 'function' ? p(anchor, calls) : p.has(anchor)
  }
  const nameOf = (el: Element | null) => (el ? (el as unknown as { anchor: string }).anchor : 'card')

  const env: TourEnv = {
    speed: 'instant',
    navigate(to: TourRoute) {
      calls.push(`navigate ${to}`)
      route = to.startsWith('?') ? `${route.split('?')[0]}${to}` : to
    },
    currentRoute: () => route,
    async find(anchor: TourAnchor) {
      calls.push(`find ${anchor}`)
      return isPresent(anchor) ? elementFor(anchor) : null
    },
    async reveal(el) {
      calls.push(`reveal ${nameOf(el)}`)
    },
    click(el) {
      calls.push(`click ${nameOf(el)}`)
      return opts.refuseClicks ? 'refused' : 'clicked'
    },
    async glide(el, signal) {
      calls.push(`glide ${nameOf(el)}`)
      if (opts.hangGlide) await pending(signal)
    },
    async press() {
      calls.push('press')
    },
    async wait(ms) {
      calls.push(`wait ${ms}`)
    },
    onProgress(status, step) {
      progress.push(`${status} ${step ?? '-'}`)
    },
  }
  return { env, calls, progress, route: () => route }
}

function tourOf(desktop: TourStep[], mobile: TourStep[] | false = false): Tour {
  return { id: 'demo', title: 'Demo', trigger: 'link', desktop, mobile }
}

function run(tour: Tour, opts: FakeOptions = {}, variant: 'desktop' | 'mobile' = 'desktop') {
  const fake = fakeEnv(opts)
  const states: TourRunState[] = []
  const runner = createTourRunner(tour, variant, fake.env, (s) => states.push(s))
  return { ...fake, runner, states }
}

describe('createTourRunner — a step', () => {
  it('runs before → find → reveal → glide → press → after → settle, in that order', async () => {
    const t = tourOf([
      {
        id: 'one',
        title: 'One',
        before: { navigate: '/explorer' },
        target: 'nav:/explorer',
        after: { navigate: '/explorer/plan' },
      },
      { id: 'two', title: 'Two', target: 'tree:plan' },
    ])
    const { runner, calls } = run(t)
    runner.start()
    await flush()
    expect(calls).toEqual([
      'navigate /explorer',
      'find nav:/explorer',
      'reveal nav:/explorer',
      'glide nav:/explorer',
      'press',
      'navigate /explorer/plan',
      // Settle waits for the next step's target.
      'find tree:plan',
    ])
    expect(runner.getState().phase).toBe('ready')
  })

  it('a pointing-only step never presses or clicks', async () => {
    const { runner, calls } = run(tourOf([{ id: 'one', title: 'One', target: 'page-action:new' }]))
    runner.start()
    await flush()
    expect(calls).toEqual(['find page-action:new', 'reveal page-action:new', 'glide page-action:new', 'wait 300'])
    expect(runner.getState().phase).toBe('ready')
  })

  it('a card-only step returns the pointer to the card', async () => {
    const { runner, calls } = run(tourOf([{ id: 'hello', title: 'Hello' }]))
    runner.start()
    await flush()
    expect(calls).toEqual(['glide card', 'wait 300'])
  })

  it("after: 'click' fires a real click on the target", async () => {
    const { runner, calls } = run(tourOf([{ id: 'menu', title: 'Menu', target: 'nav-drawer', after: 'click' }]))
    runner.start()
    await flush()
    expect(calls).toContain('click nav-drawer')
    expect(runner.getState().refused).toBe(false)
  })

  it('a refused click marks the step and still reaches ready', async () => {
    const { runner } = run(tourOf([{ id: 'del', title: 'Delete', target: 'page-action:delete', after: 'click' }]), {
      refuseClicks: true,
    })
    runner.start()
    await flush()
    expect(runner.getState()).toMatchObject({ phase: 'ready', refused: true })
  })

  it('a missing target with a before runs the before twice, then skips', async () => {
    const t = tourOf([
      { id: 'item', title: 'Item', before: { click: 'page-actions-more' }, target: 'page-action:export' },
    ])
    const { runner, calls, progress } = run(t, { present: new Set(['page-actions-more']) })
    runner.start()
    await flush()
    expect(calls).toEqual([
      'find page-actions-more',
      'click page-actions-more',
      'find page-action:export',
      'find page-actions-more',
      'click page-actions-more',
      'find page-action:export',
    ])
    expect(runner.getState()).toMatchObject({ phase: 'ready', skipped: true, target: null })
    expect(progress).toEqual(['started -', 'started item'])
  })

  it('the second before can bring the target back', async () => {
    const t = tourOf([
      { id: 'item', title: 'Item', before: { click: 'page-actions-more' }, target: 'page-action:export' },
    ])
    const present = (anchor: string, calls: string[]) =>
      anchor === 'page-actions-more' || calls.filter((c) => c === 'click page-actions-more').length >= 2
    const { runner } = run(t, { present })
    runner.start()
    await flush()
    expect(runner.getState()).toMatchObject({ phase: 'ready', skipped: false })
  })

  it('a missing target without a before skips at once', async () => {
    const { runner, calls } = run(tourOf([{ id: 'gone', title: 'Gone', target: 'nowhere', after: 'click' }]), {
      present: new Set(),
    })
    runner.start()
    await flush()
    expect(calls).toEqual(['find nowhere'])
    expect(runner.getState()).toMatchObject({ phase: 'ready', skipped: true })
  })

  it('the mobile variant runs the mobile steps', async () => {
    const t = tourOf(
      [{ id: 'd', title: 'D', target: 'nav:/explorer' }],
      [{ id: 'm', title: 'M', target: 'nav-drawer' }]
    )
    const { runner, calls } = run(t, {}, 'mobile')
    runner.start()
    await flush()
    expect(calls[0]).toBe('find nav-drawer')
  })
})

describe('createTourRunner — Next, Back and ending', () => {
  const twoSteps = tourOf([
    { id: 'agent', title: 'Agent', target: 'nav:/agent', after: { navigate: '/agent' } },
    { id: 'preview', title: 'Preview', target: 'nav:/preview', after: { navigate: '/preview' } },
  ])

  it('Next mid-glide still runs the outcome, then moves on', async () => {
    const { runner, calls } = run(twoSteps, { hangGlide: true })
    runner.start()
    await flush()
    expect(runner.getState().phase).toBe('glide')
    runner.next()
    expect(calls).toContain('navigate /agent')
    expect(calls).not.toContain('press')
    expect(runner.getState().index).toBe(1)
  })

  it('the outcome runs only once when Next comes after it', async () => {
    const { runner, calls } = run(twoSteps)
    runner.start()
    await flush()
    runner.next()
    await flush()
    expect(calls.filter((c) => c === 'navigate /agent')).toHaveLength(1)
  })

  it('Back returns to the route the previous step started on and replays it', async () => {
    const { runner, calls, route } = run(twoSteps)
    runner.start()
    await flush()
    runner.next()
    await flush()
    expect(route()).toBe('/preview')
    calls.length = 0
    runner.back()
    await flush()
    expect(calls[0]).toBe('navigate /dashboard')
    expect(calls).toContain('navigate /agent')
    expect(runner.getState()).toMatchObject({ index: 0, phase: 'ready' })
  })

  it('Back on the first step does nothing', async () => {
    const { runner, calls } = run(twoSteps)
    runner.start()
    await flush()
    const before = calls.length
    runner.back()
    expect(calls.length).toBe(before)
  })

  it('Next on the last step shows the outro; Close completes', async () => {
    const { runner, progress } = run(twoSteps)
    runner.start()
    await flush()
    runner.next()
    await flush()
    runner.next()
    expect(runner.getState().phase).toBe('outro')
    runner.finish()
    expect(runner.getState()).toMatchObject({ phase: 'ended', endedAs: 'completed' })
    expect(progress).toEqual(['started -', 'started agent', 'started preview', 'completed preview'])
  })

  it('skip records the step it left at', async () => {
    const { runner, progress } = run(twoSteps)
    runner.start()
    await flush()
    runner.skip()
    expect(runner.getState()).toMatchObject({ phase: 'ended', endedAs: 'skipped' })
    expect(progress).toEqual(['started -', 'started agent', 'skipped agent'])
  })

  it('decline from the intro records declined, and only from the intro', async () => {
    const { runner, progress } = run(twoSteps)
    runner.decline()
    expect(runner.getState()).toMatchObject({ phase: 'ended', endedAs: 'declined' })
    expect(progress).toEqual(['declined -'])
  })

  it('interrupt mid-tour is a skip; on an unstarted intro it records nothing', async () => {
    const a = run(twoSteps, { hangGlide: true })
    a.runner.start()
    await flush()
    a.runner.interrupt()
    expect(a.progress).toEqual(['started -', 'skipped agent'])
    expect(a.runner.getState().endedAs).toBe('skipped')

    const b = run(twoSteps)
    b.runner.interrupt()
    expect(b.progress).toEqual([])
    expect(b.runner.getState().phase).toBe('ended')
  })

  it('emits nothing after dispose', async () => {
    const { runner, states, progress } = run(twoSteps, { hangGlide: true })
    runner.start()
    await flush()
    const seen = states.length
    runner.dispose()
    runner.next()
    await flush()
    expect(states.length).toBe(seen)
    expect(progress).toEqual(['started -'])
  })
})
