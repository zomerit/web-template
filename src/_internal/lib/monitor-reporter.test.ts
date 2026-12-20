import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installMonitorReporter, reportBoundaryError } from './monitor-reporter'

type Sent = { url: string; body: Record<string, unknown> }

/**
 * The module holds per-session dedupe and counter state, so each test re-imports it fresh.
 * Returns the reporter plus the list of what it put on the wire.
 */
async function load(env: Record<string, string | undefined>) {
  vi.resetModules()
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v ?? '')

  const sent: Sent[] = []
  vi.stubGlobal('navigator', {
    sendBeacon: (url: string, blob: Blob) => {
      // jsdom's Blob has no sync text(); capture what was queued via the constructor arg
      // instead by re-serialising through the stub below.
      sent.push({ url, body: JSON.parse((blob as Blob & { __text: string }).__text) })
      return true
    },
  })
  // Blob in jsdom does not expose its contents synchronously — keep the source text on it.
  const RealBlob = globalThis.Blob
  vi.stubGlobal(
    'Blob',
    class extends RealBlob {
      __text: string
      constructor(parts: BlobPart[], options?: BlobPropertyBag) {
        super(parts, options)
        this.__text = String(parts[0])
      }
    }
  )

  const mod = await import('./monitor-reporter')
  return { ...mod, sent }
}

const CONFIGURED = {
  VITE_MONITOR_INGEST_URL: 'https://monitor.example.com/api/monitor/ingest',
  VITE_MONITOR_KEY: 'pub_abc123',
  VITE_MONITOR_ENV: 'live',
  VITE_COMMIT_SHA: 'deadbeef',
}

beforeEach(() => {
  vi.unstubAllEnvs()
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe('monitor reporter — activation', () => {
  it('stays silent without an ingest URL and key', async () => {
    const { reportBoundaryError: report, sent } = await load({
      VITE_MONITOR_INGEST_URL: '',
      VITE_MONITOR_KEY: '',
      VITE_MONITOR_ENV: '',
    })
    report(new Error('boom'))
    expect(sent).toHaveLength(0)
  })

  it('stays silent when the environment is not one the server accepts', async () => {
    const { reportBoundaryError: report, sent } = await load({ ...CONFIGURED, VITE_MONITOR_ENV: 'staging' })
    report(new Error('boom'))
    expect(sent).toHaveLength(0)
  })

  it('reports when fully configured', async () => {
    const { reportBoundaryError: report, sent } = await load(CONFIGURED)
    report(new Error('boom'))
    expect(sent).toHaveLength(1)
    expect(sent[0].body).toMatchObject({
      source: 'web',
      app: 'web',
      environment: 'live',
      errorType: 'Error',
      message: 'boom',
      commitSha: 'deadbeef',
    })
  })
})

describe('monitor reporter — transport', () => {
  it('carries the key in the query string so the request needs no preflight', async () => {
    const { reportBoundaryError: report, sent } = await load(CONFIGURED)
    report(new Error('boom'))
    expect(sent[0].url).toBe('https://monitor.example.com/api/monitor/ingest?k=pub_abc123')
  })

  it('appends the key to a URL that already has a query', async () => {
    const { reportBoundaryError: report, sent } = await load({
      ...CONFIGURED,
      VITE_MONITOR_INGEST_URL: 'https://monitor.example.com/api/monitor/ingest?v=2',
    })
    report(new Error('boom'))
    expect(sent[0].url).toContain('?v=2&k=pub_abc123')
  })
})

describe('monitor reporter — payload', () => {
  it('keeps app frames and drops vendor ones, so the server fingerprints on app code', async () => {
    const { reportBoundaryError: report, sent } = await load(CONFIGURED)
    const error = new Error('boom')
    error.stack = [
      'Error: boom',
      '    at Topics (/src/features/topics/Topics.tsx:41:7)',
      '    at renderWithHooks (/node_modules/react-dom/cjs/react-dom.js:1:1)',
      '    at Schedules (/src/features/schedules/Schedules.tsx:18:3)',
    ].join('\n')
    report(error)

    const frames = sent[0].body.frames as string[]
    expect(frames).toHaveLength(2)
    expect(frames[0]).toContain('Topics.tsx')
    expect(frames.join()).not.toContain('react-dom')
  })

  it('carries the component stack and route as context', async () => {
    const { reportBoundaryError: report, sent } = await load(CONFIGURED)
    report(new Error('boom'), '    at Topics\n    at Schedules')
    const context = sent[0].body.context as Record<string, string>
    expect(context.componentStack).toContain('at Topics')
    expect(typeof context.route).toBe('string')
  })

  it('handles a non-Error throw', async () => {
    const { reportBoundaryError: report, sent } = await load(CONFIGURED)
    report('a string was thrown')
    expect(sent[0].body).toMatchObject({ errorType: 'Error', message: 'a string was thrown' })
  })
})

describe('monitor reporter — flood control', () => {
  it('collapses repeats of the same failure', async () => {
    const { reportBoundaryError: report, sent } = await load(CONFIGURED)
    for (let i = 0; i < 10; i++) report(new Error('same failure'))
    expect(sent).toHaveLength(1)
  })

  it('still reports a different failure', async () => {
    const { reportBoundaryError: report, sent } = await load(CONFIGURED)
    report(new Error('first'))
    report(new Error('second'))
    expect(sent).toHaveLength(2)
  })

  it('caps a render loop so it cannot burn the project ingest quota', async () => {
    const { reportBoundaryError: report, sent } = await load(CONFIGURED)
    for (let i = 0; i < 200; i++) report(new Error(`crash ${i}`))
    expect(sent.length).toBeLessThanOrEqual(25)
  })
})

describe('monitor reporter — global listeners', () => {
  // One install for the whole block on purpose: each `load()` re-imports the module, and a
  // second install would add a second listener set to the same jsdom window — a test
  // artifact, not something a real app (which calls this once from bootstrap) can hit.
  it('reports crashes and rejections but ignores resource-load errors', async () => {
    const { installMonitorReporter: install, sent } = await load(CONFIGURED)
    install()

    // No `error` object — a 404'd image, not an app crash.
    window.dispatchEvent(new ErrorEvent('error', { message: '404 loading image.png' }))
    window.dispatchEvent(new ErrorEvent('error', { message: 'boom', error: new Error('boom') }))

    const rejection = new Event('unhandledrejection') as Event & { reason: unknown }
    rejection.reason = new Error('promise died')
    window.dispatchEvent(rejection)

    expect(sent.map((s) => s.body.message)).toEqual(['boom', 'promise died'])
  })
})

describe('exports', () => {
  it('exposes the two entry points the boundary and bootstrap use', () => {
    expect(typeof installMonitorReporter).toBe('function')
    expect(typeof reportBoundaryError).toBe('function')
  })
})
