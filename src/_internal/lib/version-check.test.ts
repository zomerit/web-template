import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAppVersionStore } from '../store/app-version'
import { checkForUpdate, parseVersionFile, reloadForMissingChunk } from './version-check'

const respond = (body: unknown, init: { status?: number; contentType?: string } = {}) =>
  vi.fn(
    async () =>
      new Response(typeof body === 'string' ? body : JSON.stringify(body), {
        status: init.status ?? 200,
        headers: { 'content-type': init.contentType ?? 'application/json' },
      })
  ) as unknown as typeof fetch

beforeEach(() => useAppVersionStore.setState({ latest: null, dismissed: false }))

describe('parseVersionFile', () => {
  it('reads a non-empty version and rejects anything else', () => {
    expect(parseVersionFile({ version: 'abc123' })).toBe('abc123')
    expect(parseVersionFile({ version: ' ' })).toBeNull()
    expect(parseVersionFile({ version: 42 })).toBeNull()
    expect(parseVersionFile(null)).toBeNull()
  })
})

describe('checkForUpdate', () => {
  it('flags a published build that differs from the running one', async () => {
    const fetchFn = respond({ version: 'new' })
    await checkForUpdate('old', fetchFn)
    expect(useAppVersionStore.getState().latest).toBe('new')
    expect(fetchFn).toHaveBeenCalledWith('/version.json', { cache: 'no-store' })
  })

  it('stays quiet when the running build is the published one', async () => {
    await checkForUpdate('same', respond({ version: 'same' }))
    expect(useAppVersionStore.getState().latest).toBeNull()
  })

  it('ignores a missing file, an html fallback and a network failure', async () => {
    await checkForUpdate('old', respond({ version: 'new' }, { status: 404 }))
    await checkForUpdate('old', respond('<!doctype html>', { contentType: 'text/html' }))
    await checkForUpdate('old', vi.fn(async () => Promise.reject(new TypeError('offline'))) as unknown as typeof fetch)
    expect(useAppVersionStore.getState().latest).toBeNull()
  })

  it('asks again after the user dismissed an earlier update', async () => {
    await checkForUpdate('old', respond({ version: 'v2' }))
    useAppVersionStore.getState().dismiss()
    await checkForUpdate('old', respond({ version: 'v2' }))
    expect(useAppVersionStore.getState().dismissed).toBe(true)
    await checkForUpdate('old', respond({ version: 'v3' }))
    expect(useAppVersionStore.getState()).toMatchObject({ latest: 'v3', dismissed: false })
  })
})

describe('reloadForMissingChunk', () => {
  const reload = vi.fn()
  const original = window.location

  beforeEach(() => {
    sessionStorage.clear()
    reload.mockReset()
    Object.defineProperty(window, 'location', { configurable: true, value: { ...original, reload } })
  })
  afterEach(() => Object.defineProperty(window, 'location', { configurable: true, value: original }))

  it('reloads once per build, then lets the error through', () => {
    expect(reloadForMissingChunk('b1')).toBe(true)
    expect(reloadForMissingChunk('b1')).toBe(false)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('reloads again once a newer build is running', () => {
    reloadForMissingChunk('b1')
    expect(reloadForMissingChunk('b2')).toBe(true)
    expect(reload).toHaveBeenCalledTimes(2)
  })
})
