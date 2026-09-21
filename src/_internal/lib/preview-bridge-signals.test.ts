import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installHmrListeners, installPreviewBridge, reportPreviewCrash } from './preview-bridge'

type Posted = {
  __sapilonPreviewSignal?: boolean
  kind?: string
  title?: string
  message?: string
  errorType?: string
  stack?: string
  prompt?: string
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

/**
 * A module that will not link is the one uncaught throw that *is* proof the preview is wrong:
 * Vite keeps the last version that loaded and does not reload, so the user is looking at code
 * that is no longer on disk. It gets the red bar the rest of this file argues against, and it
 * has to say what actually happened.
 */
describe('promoting a module failure', () => {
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

  const MISSING_EXPORT = "The requested module '/src/icons.ts?t=1789981934059' does not provide an export named 'Tags'"

  it('raises a missing export as an error, not a warning', () => {
    const posts = frame()
    installPreviewBridge()
    const before = posts.length
    const err = new SyntaxError(MISSING_EXPORT)
    window.dispatchEvent(new ErrorEvent('error', { error: err, message: err.message }))

    const [signal] = signals(posts.slice(before))
    expect(signal.kind).toBe('error')
    expect(signal.title).toBe("The latest change didn't load")
    expect(signal.message).toContain("does not provide an export named 'Tags'")
  })

  // Chrome reports a module instantiation failure with no error object in some paths. The
  // fallback is matched on the message alone, so it must not widen into resource failures.
  it('recognises one that arrives without an error object', () => {
    const posts = frame()
    installPreviewBridge()
    const before = posts.length
    window.dispatchEvent(new ErrorEvent('error', { message: MISSING_EXPORT }))

    expect(signals(posts.slice(before))[0].kind).toBe('error')
  })

  it('still ignores a resource failure that carries no error object', () => {
    const posts = frame()
    installPreviewBridge()
    const before = posts.length
    window.dispatchEvent(new ErrorEvent('error', { message: 'Failed to load resource' }))

    expect(signals(posts.slice(before))).toHaveLength(0)
  })

  it('carries its own prompt, so the studio does not describe it as a render crash', () => {
    const posts = frame()
    installPreviewBridge()
    const before = posts.length
    window.dispatchEvent(new ErrorEvent('error', { error: new SyntaxError(MISSING_EXPORT), message: MISSING_EXPORT }))

    const prompt = signals(posts.slice(before))[0].prompt ?? ''
    expect(prompt).toContain('failed to load in the preview')
    expect(prompt).not.toContain('Something went wrong')
    // The commonest cause of this exact error, and invisible from the message alone.
    expect(prompt).toContain('generated')
  })

  // `SyntaxError` alone is far too wide a test: this is the shape of a bad api response, not
  // of a broken import, and a red bar telling the user to go fix an import would be wrong.
  it('leaves a JSON parse failure a warning', () => {
    const posts = frame()
    installPreviewBridge()
    const before = posts.length
    const err = new SyntaxError('Unexpected token < in JSON at position 0')
    window.dispatchEvent(new ErrorEvent('error', { error: err, message: err.message }))

    expect(signals(posts.slice(before))[0].kind).toBe('warning')
  })

  it('leaves an ordinary throw a warning', () => {
    const posts = frame()
    installPreviewBridge()
    const before = posts.length
    window.dispatchEvent(new ErrorEvent('error', { error: new TypeError('x is not a function'), message: 'x' }))

    expect(signals(posts.slice(before))[0].kind).toBe('warning')
  })
})

/**
 * A transform failure — a syntax error, a plugin throwing, an import that will not resolve —
 * never reaches `window.onerror`: the module is never served, so there is nothing to throw.
 * Vite reports it over its own socket and paints an overlay the studio cannot read across the
 * origin, which used to leave the commonest failure in the edit loop reported as silence.
 */
describe('Vite build errors', () => {
  type Handler = (payload?: unknown) => void

  /** Stands in for `import.meta.hot`, which belongs to the bridge's module. */
  function hot() {
    const handlers: Record<string, Handler[]> = {}
    return {
      on: (event: string, cb: Handler) => void (handlers[event] ??= []).push(cb),
      emit: (event: string, payload?: unknown) => handlers[event]?.forEach((cb) => cb(payload)),
    }
  }

  function signals(posts: Posted[]): Posted[] {
    return posts.filter((p) => p.__sapilonPreviewSignal)
  }

  it('raises one as an error naming the file', () => {
    const posts = frame()
    const h = hot()
    installHmrListeners(h)
    h.emit('vite:error', {
      err: {
        message: 'Unexpected token, expected ","',
        id: '/src/features/tags/TagsRow.tsx',
        plugin: 'vite:react-babel',
        frame: '  2 | import { Tags',
      },
    })

    const [signal] = signals(posts)
    expect(signal.kind).toBe('error')
    expect(signal.title).toBe("The app didn't build")
    expect(signal.prompt).toContain('/src/features/tags/TagsRow.tsx')
    expect(signal.prompt).toContain('import { Tags')
  })

  // Recovery from a build error is a hot update, not a reload or a route change, so none of the
  // other all-clears fire — without this the fixed error leaves its bar over a working app.
  it('clears itself once an update lands', () => {
    const posts = frame()
    const h = hot()
    installHmrListeners(h)
    h.emit('vite:error', { err: { message: 'broken' } })
    h.emit('vite:afterUpdate')

    expect(posts.some((p) => (p as { __sapilonPreviewAlive?: boolean }).__sapilonPreviewAlive)).toBe(true)
  })

  it('ignores a payload with nothing to report', () => {
    const posts = frame()
    const h = hot()
    installHmrListeners(h)
    h.emit('vite:error', {})

    expect(signals(posts)).toHaveLength(0)
  })
})
