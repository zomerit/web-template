import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bootLoaderMounted, holdBootLoader, resetBootLoader } from './boot-loader'

function deferred() {
  let resolve!: () => void
  let reject!: (err: unknown) => void
  const promise = new Promise<void>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

const loader = () => document.getElementById('app-loader')
const hidden = () => loader()?.classList.contains('hidden') ?? true

describe('boot loader', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    resetBootLoader()
    const el = document.createElement('div')
    el.id = 'app-loader'
    document.body.appendChild(el)
  })

  afterEach(() => {
    loader()?.remove()
    vi.useRealTimers()
  })

  it('hides on mount when nothing holds it, then removes it after the fade', () => {
    bootLoaderMounted()
    expect(hidden()).toBe(true)
    vi.advanceTimersByTime(300)
    expect(loader()).toBeNull()
  })

  it('stays up until every hold settles, a rejected one included', async () => {
    const project = deferred()
    const access = deferred()
    holdBootLoader(project.promise)
    holdBootLoader(access.promise)
    bootLoaderMounted()
    expect(hidden()).toBe(false)

    project.resolve()
    await vi.advanceTimersByTimeAsync(0)
    expect(hidden()).toBe(false)

    access.reject(new Error('403'))
    await vi.advanceTimersByTimeAsync(0)
    expect(hidden()).toBe(true)
  })

  it('does not hide before mount, even when the holds are already done', async () => {
    holdBootLoader(Promise.resolve())
    await vi.advanceTimersByTimeAsync(0)
    expect(hidden()).toBe(false)
    bootLoaderMounted()
    expect(hidden()).toBe(true)
  })

  it('gives up on a hold that never settles', () => {
    holdBootLoader(new Promise(() => {}))
    bootLoaderMounted()
    vi.advanceTimersByTime(19_999)
    expect(hidden()).toBe(false)
    vi.advanceTimersByTime(1)
    expect(hidden()).toBe(true)
  })

  it('ignores a hold placed after the loader has gone', async () => {
    bootLoaderMounted()
    vi.advanceTimersByTime(300)
    const later = document.createElement('div')
    later.id = 'app-loader'
    document.body.appendChild(later)
    holdBootLoader(new Promise(() => {}))
    expect(later.classList.contains('hidden')).toBe(false)
  })
})
