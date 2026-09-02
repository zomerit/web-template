import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installPreviewBridge, reportPreviewCrash } from './preview-bridge'

type Posted = {
  __sapilonConsole?: boolean
  __sapilonPreviewCrash?: boolean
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

const original = { ...console }

beforeEach(() => {
  vi.stubEnv('DEV', true)
  delete window.__sapilonPreviewBridge
})

afterEach(() => {
  Object.assign(console, original)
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
    expect(posts).toHaveLength(1)
    expect(posts[0]).toMatchObject({ __sapilonConsole: true, level: 'log', text: 'hello' })
  })

  it('stays inert in a production build — a framed Live app must not leak its console', () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_MOCK', '')
    const posts = frame()
    installPreviewBridge()
    console.log('secret token')
    expect(posts).toHaveLength(0)
  })

  it('installs in a production preview build (VITE_MOCK)', () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_MOCK', 'true')
    const posts = frame()
    installPreviewBridge()
    console.log('hello')
    expect(posts).toHaveLength(1)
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
    expect(posts).toHaveLength(1)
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
    expect(posts.map((p) => p.level)).toEqual(['log', 'info', 'warn', 'error', 'debug'])
  })

  it('joins multiple arguments and serialises objects', () => {
    const posts = frame()
    installPreviewBridge()
    console.log('count', 42, { a: 1 }, true, null, undefined)
    expect(posts[0].text).toBe('count 42 {"a":1} true null undefined')
  })

  it('keeps an Error readable instead of stringifying it to {}', () => {
    const posts = frame()
    installPreviewBridge()
    console.error(new Error('Maximum update depth exceeded'))
    expect(posts[0].text).toContain('Maximum update depth exceeded')
    expect(posts[0].text).not.toBe('{}')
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
    expect(posts[0].text).toContain('Maximum update depth exceeded')
    expect(posts[0].text).toContain('at Topics')
    expect(posts[0].text).not.toContain('{}')
  })

  it('survives a circular object', () => {
    const posts = frame()
    installPreviewBridge()
    const circular: Record<string, unknown> = { name: 'loop' }
    circular.self = circular
    console.log(circular)
    expect(posts[0].text).toContain('[Circular]')
  })

  it('survives an object with a throwing getter', () => {
    const posts = frame()
    installPreviewBridge()
    console.log({
      get boom(): never {
        throw new Error('nope')
      },
    })
    expect(posts).toHaveLength(1)
  })

  it('truncates a very long message', () => {
    const posts = frame()
    installPreviewBridge()
    console.log('x'.repeat(10_000))
    expect(posts[0].text!.length).toBeLessThan(4200)
    expect(posts[0].text).toContain('more chars')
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
      expect(posts.length).toBeLessThan(60)

      vi.advanceTimersByTime(1500)
      console.log('after the window')
      const suppressed = posts.find((p) => p.text?.includes('suppressed'))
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
    expect(posts[0]).toMatchObject({ level: 'error' })
    expect(posts[0].text).toBe('Boom (app.tsx:12:3)')
  })

  it('prefers the error stack over the browser-prefixed message, without repeating it', () => {
    const posts = frame()
    installPreviewBridge()
    const error = new Error('boom')
    error.stack = 'Error: boom\n    at Topics (Topics.tsx:14:5)'
    window.dispatchEvent(new ErrorEvent('error', { message: 'Uncaught Error: boom', error }))
    expect(posts[0].text).toBe('Uncaught Error: boom\n    at Topics (Topics.tsx:14:5)')
  })

  it('relays an unhandled rejection', () => {
    const posts = frame()
    installPreviewBridge()
    const event = new Event('unhandledrejection') as Event & { reason: unknown }
    event.reason = new Error('promise died')
    window.dispatchEvent(event)
    expect(posts[0].text).toContain('Unhandled rejection:')
    expect(posts[0].text).toContain('promise died')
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
      __sapilonPreviewCrash: true,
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
    expect(posts[0].__sapilonPreviewCrash).toBe(true)
  })

  it('bypasses the console burst limiter — the flood is exactly when this must arrive', () => {
    const posts = frame()
    installPreviewBridge()
    for (let i = 0; i < 200; i++) console.error('render loop')
    const beforeCrash = posts.length
    reportPreviewCrash(new Error('the crash itself'))
    expect(posts.length).toBe(beforeCrash + 1)
    expect(posts[posts.length - 1].__sapilonPreviewCrash).toBe(true)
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
