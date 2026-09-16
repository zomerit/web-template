import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_KEY__TOKEN } from '../constants'
import { isRejectedSession, restartSignIn } from './session-expiry'

const request = (token?: string) =>
  new Request('http://app.test/api/topics', token ? { headers: { Authorization: `Bearer ${token}` } } : {})

describe('isRejectedSession', () => {
  it('is a 401 on a request that carried a token', () => {
    expect(isRejectedSession(new Response(null, { status: 401 }), request('stale'))).toBe(true)
  })

  it('leaves tokenless 401s and other statuses to the caller', () => {
    expect(isRejectedSession(new Response(null, { status: 401 }), request())).toBe(false)
    expect(isRejectedSession(new Response(null, { status: 403 }), request('t'))).toBe(false)
  })
})

describe('restartSignIn', () => {
  const reload = vi.fn()

  beforeEach(() => {
    sessionStorage.clear()
    localStorage.setItem(STORAGE_KEY__TOKEN, 'stale')
    vi.stubGlobal('location', { ...window.location, reload })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    reload.mockReset()
  })

  it('drops the token and reloads into sign-in', () => {
    expect(restartSignIn(1_000_000)).toBe(true)
    expect(localStorage.getItem(STORAGE_KEY__TOKEN)).toBeNull()
    expect(reload).toHaveBeenCalledOnce()
  })

  it('does not loop when the fresh sign-in is rejected too', () => {
    restartSignIn(1_000_000)
    localStorage.setItem(STORAGE_KEY__TOKEN, 'fresh')
    expect(restartSignIn(1_030_000)).toBe(false)
    expect(localStorage.getItem(STORAGE_KEY__TOKEN)).toBe('fresh')
    expect(restartSignIn(1_070_000)).toBe(true)
    expect(reload).toHaveBeenCalledTimes(2)
  })
})
