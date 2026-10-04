import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installPreviewBridge, reportPreviewAlive, reportPreviewCrash, reportPreviewSignal } from './preview-bridge'

type Posted = {
  __sapilonConsole?: boolean
  __sapilonPreviewSignal?: boolean
  __sapilonPreviewAlive?: boolean
  kind?: string
  title?: string
  prompt?: string
  level?: string
  text?: string
  ts?: number
  message?: string
  errorType?: string
  stack?: string
  componentStack?: string
  route?: string
}

/**
 * jsdom gives `window.parent === window`, which the bridge reads as "not framed" and
 * declines to install. Stand in a fake parent whose postMessage we can inspect, and
 * restore the real console afterwards so a patched one can't leak into other suites.
 */
function frame() {
  const posts: Posted[] = []
  const parent = { postMessage: (msg: Posted) => void posts.push(msg) }
  Object.defineProperty(window, 'parent', { value: parent, configurable: true, writable: true })
  return posts
}

/**
 * Installing also announces the app is alive (that is what retires a stale signal bar), so
 * console assertions look past it rather than counting it.
 */
function logs(posts: Posted[]): Posted[] {
  return posts.filter((p) => p.__sapilonConsole)
}

const original = { ...console }
// Installing patches `history` to notice route changes. Nothing resets that within a page —
// and nothing needs to, since a real page installs once — but this file installs per test on
// one long-lived jsdom window, so restore it or the patches stack.
const originalHistory = { pushState: history.pushState, replaceState: history.replaceState }

beforeEach(() => {
  // The bridge forwards to whatever console it found at install, and these tests log on purpose —
  // hundreds of lines in the flood tests — so give it a silent one to forward to.
  for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) console[level] = () => {}
  vi.stubEnv('DEV', true)
  delete window.__sapilonPreviewBridge
})

afterEach(() => {
  Object.assign(console, original)
  history.pushState = originalHistory.pushState
  history.replaceState = originalHistory.replaceState
  history.replaceState({}, '', '/')
  Object.defineProperty(window, 'parent', { value: window, configurable: true, writable: true })
  delete window.__sapilonPreviewBridge
  vi.unstubAllEnvs()
})

describe('installPreviewBridge — activation', () => {
  it('does not install when the app is not framed', () => {
    const before = console.log
    installPreviewBridge()
    expect(console.log).toBe(before)
    expect(window.__sapilonPreviewBridge).toBeUndefined()
  })

  it('installs when framed in a dev build', () => {
    const posts = frame()
    installPreviewBridge()
    console.log('hello')
    expect(window.__sapilonPreviewBridge).toBe(true)
    expect(logs(posts)).toHaveLength(1)
    expect(logs(posts)[0]).toMatchObject({ __sapilonConsole: true, level: 'log', text: 'hello' })
  })

  it('stays inert in a production build — a framed Live app must not leak its console', () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_MOCK', '')
    const posts = frame()
    installPreviewBridge()
    console.log('secret token')
    expect(logs(posts)).toHaveLength(0)
  })

  it('installs in a production preview build (VITE_MOCK)', () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_MOCK', 'true')
    const posts = frame()
    installPreviewBridge()
    console.log('hello')
    expect(logs(posts)).toHaveLength(1)
  })

  it('stands down when the API-injected bridge already installed', () => {
    frame()
    window.__sapilonPreviewBridge = true
    const before = console.log
    installPreviewBridge()
    expect(console.log).toBe(before)
  })

  it('is idempotent — a second call does not double-wrap', () => {
    const posts = frame()
    installPreviewBridge()
    installPreviewBridge()
    console.log('once')
    expect(logs(posts)).toHaveLength(1)
  })

  it('keeps forwarding to the original console', () => {
    frame()
    const spy = vi.fn()
    console.log = spy
    installPreviewBridge()
    console.log('through')
    expect(spy).toHaveBeenCalledWith('through')
  })
})

describe('installPreviewBridge — serialisation', () => {
  it('relays every console level', () => {
    const posts = frame()
    installPreviewBridge()
    console.log('a')
    console.info('b')
    console.warn('c')
    console.error('d')
    console.debug('e')
    expect(logs(posts).map((p) => p.level)).toEqual(['log', 'info', 'warn', 'error', 'debug'])
  })

  it('joins multiple arguments and serialises objects', () => {
    const posts = frame()
    installPreviewBridge()
    console.log('count', 42, { a: 1 }, true, null, undefined)
    expect(logs(posts)[0].text).toBe('count 42 {"a":1} true null undefined')
  })

  it('keeps an Error readable instead of stringifying it to {}', () => {
    const posts = frame()
    installPreviewBridge()
    console.error(new Error('Maximum update depth exceeded'))
    expect(logs(posts)[0].text).toContain('Maximum update depth exceeded')
    expect(logs(posts)[0].text).not.toBe('{}')
  })

  it('keeps a cross-realm Error readable — `instanceof` fails across an iframe boundary', () => {
    const posts = frame()
    installPreviewBridge()
    // What an Error constructed in another realm looks like here: right brand and shape,
    // wrong constructor. Serialising it as a plain object would print `{}`.
    const foreign = Object.create(null) as { message: string; stack: string; name: string }
    foreign.name = 'Error'
    foreign.message = 'Maximum update depth exceeded'
    foreign.stack = 'Error: Maximum update depth exceeded\n    at Topics'
    expect(foreign instanceof Error).toBe(false)

    console.error('[RouteErrorBoundary]', foreign)
    expect(logs(posts)[0].text).toContain('Maximum update depth exceeded')
    expect(logs(posts)[0].text).toContain('at Topics')
    expect(logs(posts)[0].text).not.toContain('{}')
  })

  it('survives a circular object', () => {
    const posts = frame()
    installPreviewBridge()
    const circular: Record<string, unknown> = { name: 'loop' }
    circular.self = circular
    console.log(circular)
    expect(logs(posts)[0].text).toContain('[Circular]')
  })

  it('survives an object with a throwing getter', () => {
    const posts = frame()
    installPreviewBridge()
    console.log({
      get boom(): never {
        throw new Error('nope')
      },
    })
    expect(logs(posts)).toHaveLength(1)
  })

  it('truncates a very long message', () => {
    const posts = frame()
    installPreviewBridge()
    console.log('x'.repeat(10_000))
    expect(logs(posts)[0].text!.length).toBeLessThan(4200)
    expect(logs(posts)[0].text).toContain('more chars')
  })
})

describe('installPreviewBridge — React dev-build noise', () => {
  const FLUSH_SYNC =
    'flushSync was called from inside a lifecycle method. React cannot flush when React is already rendering. Consider moving this call to a scheduler task or micro task.'

  it("relays the flushSync warning at debug — it is not the project's error to fix", () => {
    const posts = frame()
    installPreviewBridge()
    console.error(FLUSH_SYNC)
    expect(logs(posts)[0].level).toBe('debug')
  })

  it('keeps the text intact, so it is still readable for anyone who looks', () => {
    const posts = frame()
    installPreviewBridge()
    console.error(FLUSH_SYNC)
    expect(logs(posts)[0].text).toBe(FLUSH_SYNC)
  })

  it("leaves the app's own errors alone", () => {
    const posts = frame()
    installPreviewBridge()
    console.error('TypeError: topic.title is not a function')
    console.warn('Maximum update depth exceeded')
    expect(logs(posts).map((p) => p.level)).toEqual(['error', 'warn'])
  })

  it('demotes only the loud levels — a matching log line is already quiet', () => {
    const posts = frame()
    installPreviewBridge()
    console.log(FLUSH_SYNC)
    expect(logs(posts)[0].level).toBe('log')
  })

  it('only matches the warning at the head of the message, not a mention of it', () => {
    const posts = frame()
    installPreviewBridge()
    console.error(`Uncaught Error: our own wrapper saw ${FLUSH_SYNC}`)
    expect(logs(posts)[0].level).toBe('error')
  })
})

describe('installPreviewBridge — flood control', () => {
  it('caps a burst and reports how many it swallowed', () => {
    vi.useFakeTimers()
    try {
      const posts = frame()
      installPreviewBridge()
      // A render loop: far more than one window's worth of identical errors.
      for (let i = 0; i < 200; i++) console.error('Maximum update depth exceeded')
      expect(logs(posts).length).toBeLessThan(60)

      vi.advanceTimersByTime(1500)
      console.log('after the window')
      const suppressed = logs(posts).find((p) => p.text?.includes('suppressed'))
      expect(suppressed).toBeDefined()
      expect(suppressed!.text).toContain('160')
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('installPreviewBridge — global error events', () => {
  it('relays an uncaught error with its location', () => {
    const posts = frame()
    installPreviewBridge()
    window.dispatchEvent(new ErrorEvent('error', { message: 'Boom', filename: 'app.tsx', lineno: 12, colno: 3 }))
    expect(logs(posts)[0]).toMatchObject({ level: 'error' })
    expect(logs(posts)[0].text).toBe('Boom (app.tsx:12:3)')
  })

  it('prefers the error stack over the browser-prefixed message, without repeating it', () => {
    const posts = frame()
    installPreviewBridge()
    const error = new Error('boom')
    error.stack = 'Error: boom\n    at Topics (Topics.tsx:14:5)'
    window.dispatchEvent(new ErrorEvent('error', { message: 'Uncaught Error: boom', error }))
    expect(logs(posts)[0].text).toBe('Uncaught Error: boom\n    at Topics (Topics.tsx:14:5)')
  })

  it('relays an unhandled rejection', () => {
    const posts = frame()
    installPreviewBridge()
    const event = new Event('unhandledrejection') as Event & { reason: unknown }
    event.reason = new Error('promise died')
    window.dispatchEvent(event)
    expect(logs(posts)[0].text).toContain('Unhandled rejection:')
    expect(logs(posts)[0].text).toContain('promise died')
  })
})

describe('reportPreviewCrash', () => {
  it('posts the fields the studio needs to build a fix prompt', () => {
    const posts = frame()
    const error = new Error('Maximum update depth exceeded')
    error.stack = 'Error: Maximum update depth exceeded\n    at Topics'
    reportPreviewCrash(error, '    at Topics\n    at Schedules')

    expect(posts).toHaveLength(1)
    expect(posts[0]).toMatchObject({
      __sapilonPreviewSignal: true,
      kind: 'error',
      title: 'This page stopped working',
      errorType: 'Error',
      message: 'Maximum update depth exceeded',
    })
    expect(posts[0].componentStack).toContain('at Schedules')
    expect(posts[0].stack).toContain('at Topics')
    expect(typeof posts[0].route).toBe('string')
  })

  it('reports even when the legacy API-injected forwarder owns the console channel', () => {
    const posts = frame()
    window.__sapilonPreviewBridge = true
    installPreviewBridge() // stands down, as designed
    reportPreviewCrash(new Error('still reported'))
    expect(posts).toHaveLength(1)
    expect(posts[0].__sapilonPreviewSignal).toBe(true)
  })

  it('bypasses the console burst limiter — the flood is exactly when this must arrive', () => {
    const posts = frame()
    installPreviewBridge()
    for (let i = 0; i < 200; i++) console.error('render loop')
    const beforeCrash = posts.length
    reportPreviewCrash(new Error('the crash itself'))
    expect(posts.length).toBe(beforeCrash + 1)
    expect(posts[posts.length - 1].__sapilonPreviewSignal).toBe(true)
  })

  it('stays silent outside a preview build', () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_MOCK', '')
    const posts = frame()
    reportPreviewCrash(new Error('production crash'))
    expect(posts).toHaveLength(0)
  })

  it('stays silent when the app is not framed', () => {
    const posts: Posted[] = []
    const spy = vi.spyOn(window, 'postMessage').mockImplementation(((m: Posted) => posts.push(m)) as never)
    reportPreviewCrash(new Error('top-level crash'))
    expect(posts).toHaveLength(0)
    spy.mockRestore()
  })

  it('handles a non-Error throw without losing the report', () => {
    const posts = frame()
    reportPreviewCrash('a string was thrown')
    expect(posts[0].message).toBe('a string was thrown')
    expect(posts[0].errorType).toBe('Error')
  })
})

describe('reportPreviewSignal — the advisory kinds', () => {
  it('carries a hint with its own ready-made ask', () => {
    const posts = frame()
    reportPreviewSignal({
      kind: 'hint',
      title: 'This page loads slowly',
      message: 'It makes 40 API calls when it opens.',
      prompt: 'Batch the requests on the Topics page.',
    })

    expect(posts[0]).toMatchObject({
      __sapilonPreviewSignal: true,
      kind: 'hint',
      title: 'This page loads slowly',
      prompt: 'Batch the requests on the Topics page.',
    })
  })

  it('stays silent outside a preview build, like every other channel', () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_MOCK', '')
    const posts = frame()
    reportPreviewSignal({ kind: 'warning', title: 'x', message: 'y' })
    expect(posts).toHaveLength(0)
  })
})

describe('reportPreviewAlive — what retires a stale bar', () => {
  it('announces on boot, so a reload after the fix clears the bar', () => {
    const posts = frame()
    installPreviewBridge()
    expect(posts.filter((p) => p.__sapilonPreviewAlive)).toHaveLength(1)
  })

  it('announces on a real route change', () => {
    const posts = frame()
    installPreviewBridge()
    const before = posts.length
    history.pushState({}, '', '/schedules')
    expect(posts.slice(before).filter((p) => p.__sapilonPreviewAlive)).toHaveLength(1)
  })

  it('ignores a same-path replaceState — routers use it for things that are not navigations', () => {
    const posts = frame()
    installPreviewBridge()
    history.pushState({}, '', '/topics')
    const before = posts.length
    history.replaceState({}, '', '/topics?tab=2')
    expect(posts.slice(before)).toHaveLength(0)
  })

  it('stays silent outside a preview build', () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_MOCK', '')
    const posts = frame()
    reportPreviewAlive()
    expect(posts).toHaveLength(0)
  })
})
