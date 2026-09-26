import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_KEY__TOKEN } from '../constants'
import {
  clearToken,
  endSession,
  getDevUser,
  getFrameToken,
  getToken,
  resetFrameKeyForTests,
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
})
