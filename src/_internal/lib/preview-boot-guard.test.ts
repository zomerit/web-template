import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildBootPrompt, installBootGuard } from './preview-boot-guard'

type Posted = {
  __sapilonPreviewSignal?: boolean
  __sapilonConsole?: boolean
  kind?: string
  title?: string
  message?: string
  errorType?: string
  prompt?: string
  text?: string
}

/**
 * jsdom gives `window.parent === window`, which the guard reads as "not framed" and declines
 * to install — which is also what keeps importing this file from installing anything. Stand in
 * a fake parent whose postMessage we can inspect, then install explicitly.
 */
function frame(): Posted[] {
  const posts: Posted[] = []
  const parent = { postMessage: (msg: Posted) => void posts.push(msg) }
  Object.defineProperty(window, 'parent', { value: parent, configurable: true, writable: true })
  return posts
}

function signals(posts: Posted[]): Posted[] {
  return posts.filter((p) => p.__sapilonPreviewSignal)
}

function loader(): HTMLElement {
  const el = document.createElement('div')
  el.id = 'app-loader'
  el.innerHTML = '<div class="loader-ring"></div>'
  document.body.append(el)
  return el
}

function crashBoot(error: Error) {
  window.dispatchEvent(new ErrorEvent('error', { error, message: error.message }))
}

beforeEach(() => {
  vi.useFakeTimers()
  document.body.innerHTML = ''
  delete window.__sapilonPreviewBridge
})

afterEach(() => {
  dispose()
  dispose = () => {}
  vi.useRealTimers()
  Object.defineProperty(window, 'parent', { value: window, configurable: true, writable: true })
  delete window.__sapilonPreviewBridge
})

/**
 * Every case installs its own guard and disposes it afterwards: the guard speaks once per
 * install, so a listener left behind by an earlier case would answer the next one's error too.
 */
let dispose = () => {}

describe('the boot guard', () => {
  it('reports an import that never linked, before any deadline', () => {
    const posts = frame()
    loader()
    dispose = installBootGuard()

    crashBoot(new SyntaxError("The requested module '/src/icons.ts' does not provide an export named 'Tags'"))

    const [signal] = signals(posts)
    expect(signal.kind).toBe('error')
    expect(signal.title).toBe("The app didn't start")
    expect(signal.message).toContain("does not provide an export named 'Tags'")
  })

  // The Console tab is where a user who dismissed the bar goes looking, and on this path the
  // bridge's console relay never ran — so without this the tab is empty for the one failure it
  // most needs to show.
  it('puts the same error in the Console tab', () => {
    const posts = frame()
    loader()
    dispose = installBootGuard()

    crashBoot(new SyntaxError('no export named Tags'))

    expect(posts.filter((p) => p.__sapilonConsole)).toHaveLength(1)
  })

  // The spinner is what the user is actually looking at, and a spinner that never resolves is
  // the most confusing thing this failure does.
  it('replaces the spinner with what happened', () => {
    frame()
    const el = loader()
    dispose = installBootGuard()

    crashBoot(new SyntaxError('no export named Tags'))

    expect(el.querySelector('.loader-ring')).toBeNull()
    expect(el.textContent).toContain('no export named Tags')
  })

  it('reports a boot that produced no error at all once the deadline passes', () => {
    const posts = frame()
    loader()
    dispose = installBootGuard()

    vi.advanceTimersByTime(20_000)

    const [signal] = signals(posts)
    expect(signal.kind).toBe('error')
    expect(signal.errorType).toBe('BootFailure')
  })

  // `installPreviewBridge()` is the first thing `bootstrap()` does, so the flag being set means
  // the module graph evaluated — from there the app reports on itself and the guard must not
  // duplicate it or contradict it.
  it('stands down once the app has started', () => {
    const posts = frame()
    loader()
    dispose = installBootGuard()
    window.__sapilonPreviewBridge = true

    crashBoot(new SyntaxError('no export named Tags'))
    vi.advanceTimersByTime(20_000)

    expect(signals(posts)).toHaveLength(0)
  })

  it('raises exactly one bar when a broken import cascades', () => {
    const posts = frame()
    loader()
    dispose = installBootGuard()

    for (let i = 0; i < 5; i++) crashBoot(new SyntaxError(`no export named Icon${i}`))
    vi.advanceTimersByTime(20_000)

    expect(signals(posts)).toHaveLength(1)
  })

  // Not by dispatching an error and watching nothing happen — an uncaught error with no
  // listener is itself a failure. Inert means it never reaches for the window at all.
  it('is inert outside a framed preview', () => {
    const listen = vi.spyOn(window, 'addEventListener')
    loader()
    dispose = installBootGuard()
    vi.advanceTimersByTime(20_000)

    expect(listen).not.toHaveBeenCalledWith('error', expect.anything())
    listen.mockRestore()
  })
})

describe('the prompt behind "Fix this"', () => {
  // The studio's own `buildSignalPrompt` describes a React crash ("the page crashed and showed
  // Something went wrong"), which is the wrong story for code that never ran.
  it('says the app never started, not that it crashed', () => {
    const prompt = buildBootPrompt({ message: "does not provide an export named 'Tags'", errorType: 'SyntaxError' })
    expect(prompt).toContain('never started')
    expect(prompt).not.toContain('crashed')
    expect(prompt).toContain("does not provide an export named 'Tags'")
  })

  // The commonest cause of this exact error, and invisible from the message alone.
  it('names a stale generated file as the usual cause', () => {
    expect(buildBootPrompt({ message: 'no export named Tags' })).toContain('src/icons.ts')
  })

  it('asks the agent to check the dev server when there was no error to report', () => {
    const prompt = buildBootPrompt(null)
    expect(prompt).toContain('dev server')
    expect(prompt).toContain('src/main.tsx')
  })
})

// The exported entry point exists for the tests above; the module also self-installs on import,
// which this asserts is harmless outside a preview.
it('does not install itself when imported outside a preview', () => {
  expect(() => installBootGuard()).not.toThrow()
})
