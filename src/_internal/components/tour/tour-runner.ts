import type { Tour, TourAnchor, TourRoute, TourStatus, TourStep, TourVariant } from './tour-types'

// RFC 0126 §7 — the runner steps through a tour. It is pure: everything it touches (the router,
// the DOM, the pointer, timers, progress) comes through `TourEnv`, so it is tested as plain functions
// and `TourHost` decides what each call means.

export type TourSpeed = 'normal' | 'instant'

export type TourEnv = {
  speed: TourSpeed
  navigate(to: TourRoute): void
  /** pathname + search, relative to the app. */
  currentRoute(): string
  /** Before a step looks for its own target: e.g. close a menu that hides the rest of the page. */
  prepare?(anchor: TourAnchor): void
  find(anchor: TourAnchor, opts: { timeoutMs: number; signal: AbortSignal }): Promise<Element | null>
  reveal(el: Element, signal: AbortSignal): Promise<void>
  click(el: Element): 'clicked' | 'refused'
  /** Move the pointer to the element's centre (null: back to the card). Resolves when it arrives. */
  glide(el: Element | null, signal: AbortSignal): Promise<void>
  /** Press, ripple and sound. */
  press(signal: AbortSignal): Promise<void>
  wait(ms: number, signal: AbortSignal): Promise<void>
  onProgress(status: TourStatus, step: string | null): void
}

export type TourPhase =
  'intro' | 'card' | 'before' | 'find' | 'glide' | 'click' | 'after' | 'settle' | 'ready' | 'outro' | 'ended'

export type TourRunState = {
  tour: Tour
  variant: TourVariant
  steps: TourStep[]
  index: number
  phase: TourPhase
  target: Element | null
  /** The step's target wasn't found; the card shows its text with no pointer. */
  skipped: boolean
  /** The step's real click was refused (RFC §7.3); it only pointed. */
  refused: boolean
  endedAs?: TourStatus
}

export type TourRunner = {
  /** intro → step 0 */
  start(): void
  next(): void
  back(): void
  skip(): void
  /** The intro's "Not now". */
  decline(): void
  /** The outro's Close. */
  finish(): void
  /** A route change the tour didn't make. */
  interrupt(): void
  getState(): TourRunState
  dispose(): void
}

/** How long a step waits for its target, and for the outcome of its click. */
export const FIND_TIMEOUT_MS = 4000
const SETTLE_MS = 300

const MID_STEP: ReadonlySet<TourPhase> = new Set(['card', 'before', 'find', 'glide', 'click', 'after', 'settle'])

export function createTourRunner(
  tour: Tour,
  variant: TourVariant,
  env: TourEnv,
  onChange: (state: TourRunState) => void
): TourRunner {
  const steps = variant === 'mobile' ? tour.mobile || [] : tour.desktop
  let state: TourRunState = {
    tour,
    variant,
    steps,
    index: 0,
    phase: 'intro',
    target: null,
    skipped: false,
    refused: false,
  }
  let controller: AbortController | null = null
  let afterDone = false
  let disposed = false
  const startRoutes: string[] = []

  function set(patch: Partial<TourRunState>) {
    if (disposed) return
    state = { ...state, ...patch }
    onChange(state)
  }

  function progress(status: TourStatus, step: string | null) {
    if (!disposed) env.onProgress(status, step)
  }

  function abortStep() {
    controller?.abort()
    controller = null
  }

  async function runBefore(before: NonNullable<TourStep['before']>, signal: AbortSignal) {
    if ('navigate' in before) {
      env.navigate(before.navigate)
      return
    }
    const el = await env.find(before.click, { timeoutMs: FIND_TIMEOUT_MS, signal })
    if (el && !signal.aborted) env.click(el)
  }

  /** The step's outcome. Runs at most once per step, whether the sequence reaches it or Next jumps there. */
  function doAfter(step: TourStep, el: Element | null) {
    if (afterDone || !step.after) return
    afterDone = true
    if (step.after === 'click') {
      if (el && env.click(el) === 'refused') set({ refused: true })
    } else {
      env.navigate(step.after.navigate)
    }
  }

  async function settle(index: number, signal: AbortSignal) {
    const following = steps[index + 1]
    if (following?.target && !following.before) {
      await env.find(following.target, { timeoutMs: FIND_TIMEOUT_MS, signal })
    } else {
      await env.wait(SETTLE_MS, signal)
    }
  }

  async function sequence(step: TourStep, index: number, signal: AbortSignal) {
    if (step.before) {
      set({ phase: 'before' })
      await runBefore(step.before, signal)
      if (signal.aborted) return
    }

    let el: Element | null = null
    if (step.target) {
      set({ phase: 'find' })
      env.prepare?.(step.target)
      el = await env.find(step.target, { timeoutMs: FIND_TIMEOUT_MS, signal })
      if (signal.aborted) return
      if (!el && step.before) {
        // A menu that closed, or a Back from a later step: set up once more and look again.
        await runBefore(step.before, signal)
        if (signal.aborted) return
        env.prepare?.(step.target)
        el = await env.find(step.target, { timeoutMs: FIND_TIMEOUT_MS, signal })
        if (signal.aborted) return
      }
      if (!el) {
        set({ phase: 'ready', skipped: true })
        progress('started', step.id)
        return
      }
      set({ target: el })
      await env.reveal(el, signal)
      if (signal.aborted) return
      set({ phase: 'glide' })
      await env.glide(el, signal)
      if (signal.aborted) return
      if (step.after) {
        set({ phase: 'click' })
        await env.press(signal)
        if (signal.aborted) return
      }
    } else {
      set({ phase: 'glide' })
      await env.glide(null, signal)
      if (signal.aborted) return
    }

    if (step.after) {
      set({ phase: 'after' })
      doAfter(step, el)
    }
    set({ phase: 'settle' })
    await settle(index, signal)
    if (signal.aborted) return
    set({ phase: 'ready' })
    progress('started', step.id)
  }

  function runStep(index: number) {
    abortStep()
    const own = new AbortController()
    controller = own
    afterDone = false
    startRoutes[index] = env.currentRoute()
    set({ index, phase: 'card', target: null, skipped: false, refused: false })
    sequence(steps[index], index, own.signal).catch((error: unknown) => {
      // An env call rejected because the step was left: expected. Anything else is a bug.
      if (!own.signal.aborted) console.error('[tour]', error)
    })
  }

  /** Jump the current step to its end state: abort what is in flight, but the outcome still happens. */
  function finishCurrentStep() {
    if (!MID_STEP.has(state.phase)) return
    const step = steps[state.index]
    abortStep()
    doAfter(step, state.target)
  }

  function end(status: TourStatus | undefined) {
    abortStep()
    set({ phase: 'ended', endedAs: status })
  }

  return {
    start() {
      if (state.phase !== 'intro' || steps.length === 0) return
      progress('started', null)
      runStep(0)
    },
    next() {
      if (state.phase === 'intro' || state.phase === 'outro' || state.phase === 'ended') return
      finishCurrentStep()
      if (state.index >= steps.length - 1) {
        abortStep()
        set({ phase: 'outro' })
      } else {
        runStep(state.index + 1)
      }
    },
    back() {
      if (state.index === 0 || !(MID_STEP.has(state.phase) || state.phase === 'ready')) return
      abortStep()
      const previous = state.index - 1
      const route = startRoutes[previous]
      if (route && route !== env.currentRoute()) env.navigate(route as TourRoute)
      runStep(previous)
    },
    skip() {
      if (state.phase === 'ended') return
      progress('skipped', state.phase === 'intro' ? null : steps[state.index].id)
      end('skipped')
    },
    decline() {
      if (state.phase !== 'intro') return
      progress('declined', null)
      end('declined')
    },
    finish() {
      if (state.phase !== 'outro') return
      progress('completed', steps[steps.length - 1].id)
      end('completed')
    },
    interrupt() {
      if (state.phase === 'ended') return
      // An intro nobody started is not a skip — the person never saw a step.
      if (state.phase === 'intro') return end(undefined)
      if (state.phase === 'outro') {
        progress('completed', steps[steps.length - 1].id)
        return end('completed')
      }
      progress('skipped', steps[state.index].id)
      end('skipped')
    },
    getState: () => state,
    dispose() {
      abortStep()
      disposed = true
    },
  }
}
