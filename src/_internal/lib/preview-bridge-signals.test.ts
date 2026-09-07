import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installPreviewBridge, reportPreviewCrash } from './preview-bridge'

type Posted = {
  __sapilonPreviewSignal?: boolean
  kind?: string
  title?: string
  message?: string
  errorType?: string
  stack?: string
}

/**
 * Its own file, not a block in `preview-bridge.test.ts`, because promotion is guarded by
 * module-level state — installed-once listeners, the last crash seen, the throttle clock —
 * and a suite that installs per test would carry that state between cases.
 *
 * jsdom gives `window.parent === window`, which the bridge reads as "not framed" and declines
 * to install. Stand in a fake parent whose postMessage we can inspect.
 */
function frame() {
  const posts: Posted[] = []
  const parent = { postMessage: (msg: Posted) => void posts.push(msg) }
  Object.defineProperty(window, 'parent', { value: parent, configurable: true, writable: true })
  return posts
}

beforeEach(() => {
  vi.stubEnv('DEV', true)
  delete window.__sapilonPreviewBridge
})

afterEach(() => {
  Object.defineProperty(window, 'parent', { value: window, configurable: true, writable: true })
  delete window.__sapilonPreviewBridge
  vi.unstubAllEnvs()
})

/**
 * Uncaught throws promoted to the signal bar — the half of the error→fix loop the React error
 * boundary structurally cannot reach: anything raised from an event handler, a promise
 * continuation, a timer, or a third-party library's own loop.
 */
let clock = new Date('2026-01-01T00:00:00Z').getTime()

describe('promoting an uncaught error', () => {
  /**
   * Promotion is rate-limited off the wall clock, so tests own the clock — and each test
   * starts a minute after the last. Resetting to a fixed instant would leave the throttle's
   * "last promoted at" reading from the previous test and silently swallow the first signal
   * of every case after it.
   */
  beforeEach(() => {
    vi.useFakeTimers()
    clock += 60_000
    vi.setSystemTime(clock)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  function signals(posts: Posted[]): Posted[] {
    return posts.filter((p) => p.__sapilonPreviewSignal)
  }

  function throwUncaught(error: Error) {
    window.dispatchEvent(new ErrorEvent('error', { error, message: error.message }))
  }

  function rejectUnhandled(reason: unknown) {
    const e = new Event('unhandledrejection') as Event & { reason?: unknown }
    e.reason = reason
    window.dispatchEvent(e)
  }

  it('raises it as a warning, carrying the stack', () => {
    const posts = frame()
    installPreviewBridge()
    const before = posts.length
    const err = new Error('Please use the NodeViewWrapper component for your node view.')
    err.stack = 'Error: NodeViewWrapper\n    at get dom (tiptap.js:1)'
    throwUncaught(err)

    const [signal] = signals(posts.slice(before))
    expect(signal.kind).toBe('warning')
    expect(signal.message).toContain('NodeViewWrapper')
    expect(signal.stack).toContain('at get dom')
  })

  // The distinction the whole design rests on: only a boundary crash proves the page is dead,
  // so only a boundary crash gets the red bar's "This page stopped working".
  it('never claims the page stopped working', () => {
    const posts = frame()
    installPreviewBridge()
    const before = posts.length
    throwUncaught(new Error('boom'))

    const [signal] = signals(posts.slice(before))
    expect(signal.kind).not.toBe('error')
    expect(signal.title).toBe('Something on this page failed')
  })

  it('promotes an unhandled rejection too', () => {
    const posts = frame()
    installPreviewBridge()
    const before = posts.length
    rejectUnhandled(new Error('Failed to fetch'))

    expect(signals(posts.slice(before))[0].message).toBe('Failed to fetch')
  })

  // A failed <img>/<script> fires `error` with no error object. It is not a throw in the
  // app's code, and a bar offering to go fix it would be pointing at nothing.
  it('ignores a resource that failed to load', () => {
    const posts = frame()
    installPreviewBridge()
    const before = posts.length
    window.dispatchEvent(new ErrorEvent('error', { message: 'Failed to load resource' }))

    expect(signals(posts.slice(before))).toHaveLength(0)
  })

  // React rethrows an error a boundary already handled, so the same crash arrives here a
  // moment later. Without this the red bar would be replaced by an amber one describing it.
  it('does not second-guess a crash the boundary just reported', () => {
    const posts = frame()
    installPreviewBridge()
    reportPreviewCrash(new Error('render exploded'))
    const before = posts.length
    vi.setSystemTime(Date.now() + 500)
    throwUncaught(new Error('render exploded'))

    expect(signals(posts.slice(before))).toHaveLength(0)
  })

  it('still promotes a different error after a crash', () => {
    const posts = frame()
    installPreviewBridge()
    reportPreviewCrash(new Error('render exploded'))
    const before = posts.length
    vi.setSystemTime(Date.now() + 500)
    throwUncaught(new Error('something else entirely'))

    expect(signals(posts.slice(before))).toHaveLength(1)
  })

  // A throw inside a render loop fires this thousands of times a second. The signal channel
  // sits outside the console burst limiter on purpose, so it needs its own floor.
  it('does not flood the studio when the app throws in a loop', () => {
    const posts = frame()
    installPreviewBridge()
    const before = posts.length
    for (let i = 0; i < 50; i++) throwUncaught(new Error(`boom ${i}`))

    expect(signals(posts.slice(before))).toHaveLength(1)
  })

  it('reports again once the throttle window has passed', () => {
    const posts = frame()
    installPreviewBridge()
    const before = posts.length
    throwUncaught(new Error('first'))
    vi.setSystemTime(Date.now() + 2500)
    throwUncaught(new Error('second'))

    expect(signals(posts.slice(before))).toHaveLength(2)
  })
})
