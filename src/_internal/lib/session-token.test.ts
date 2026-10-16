import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_KEY__TOKEN } from '../constants'
import {
  clearToken,
  endSession,
  getDevUser,
  getFrameToken,
  getToken,
  isSignedOut,
  resetFrameKeyForTests,
  devSignOut,
  setDevUser,
  setToken,
} from './session-token'

function frame(name: string) {
  window.name = name
  resetFrameKeyForTests()
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  frame('')
})

afterEach(() => {
  vi.unstubAllEnvs()
  frame('')
})

describe('without dev sign-in', () => {
  it('keeps the token in localStorage, as it always has', () => {
    setToken('t1')
    expect(localStorage.getItem(STORAGE_KEY__TOKEN)).toBe('t1')
    expect(getToken()).toBe('t1')
    expect(getFrameToken()).toBeUndefined()
    expect(getDevUser()).toBeUndefined()
  })
})

describe('with dev sign-in', () => {
  beforeEach(() => vi.stubEnv('VITE_DEV_BYPASS_AUTH', 'true'))

  it('stores the token per frame and drops a leftover shared one', () => {
    localStorage.setItem(STORAGE_KEY__TOKEN, 'old-bypass')
    frame('preview-b')
    setToken('bob')
    expect(sessionStorage.getItem('token@preview-b')).toBe('bob')
    expect(localStorage.getItem(STORAGE_KEY__TOKEN)).toBeNull()
    expect(getToken()).toBe('bob')

    frame('preview-a')
    expect(getToken()).toBeUndefined()
  })

  it('still reads a token an old app-init wrote to localStorage', () => {
    localStorage.setItem(STORAGE_KEY__TOKEN, 'legacy')
    expect(getToken()).toBe('legacy')
    expect(getFrameToken()).toBeUndefined()
  })

  it('clearToken keeps the test user; endSession forgets it', () => {
    setToken('alice')
    setDevUser('alice@example.test')
    localStorage.setItem(STORAGE_KEY__TOKEN, 'legacy')

    clearToken()
    expect(getToken()).toBeUndefined()
    expect(getDevUser()).toBe('alice@example.test')

    endSession()
    expect(getDevUser()).toBeUndefined()
  })

  it('logout marks the frame signed out until the next sign-in', () => {
    setToken('alice')
    setDevUser('alice@example.test')
    endSession()
    expect(isSignedOut()).toBe(true)
    setDevUser('bob@example.test')
    expect(isSignedOut()).toBe(false)
  })

  it('devSignOut ends the session and returns to the start, where the page shows', () => {
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign })
    setToken('alice')
    setDevUser('alice@example.test')

    expect(devSignOut()).toBe(true)
    expect(getToken()).toBeUndefined()
    expect(getDevUser()).toBeUndefined()
    expect(assign).toHaveBeenCalledWith('/')
    vi.unstubAllGlobals()
  })
})

describe('devSignOut without dev sign-in', () => {
  it('does nothing, leaving the real logout to the caller', () => {
    setToken('t1')
    expect(devSignOut()).toBe(false)
    expect(getToken()).toBe('t1')
  })
})

describe('endSession and Quick help progress (RFC 0126)', () => {
  it('drops the per-account tour progress copies and nothing else', () => {
    localStorage.setItem('tour:progress:acc-1', '[]')
    localStorage.setItem('tour:progress:acc-1:pending', '[]')
    localStorage.setItem('tour:sound', 'off')
    endSession()
    expect(localStorage.getItem('tour:progress:acc-1')).toBeNull()
    expect(localStorage.getItem('tour:progress:acc-1:pending')).toBeNull()
    expect(localStorage.getItem('tour:sound')).toBe('off')
    localStorage.removeItem('tour:sound')
  })
})

describe('endSession inside the iOS app (RFC 0135 §5.4)', () => {
  afterEach(() => {
    delete window.sapilonNative
  })

  it('tells the app the session ended, so it shows its sign-in screen', () => {
    const call = vi.fn(async () => null)
    window.sapilonNative = { platform: 'ios', version: '2', call }
    endSession()
    expect(call).toHaveBeenCalledWith('signedOut', undefined)
  })
})
