import { beforeEach, describe, expect, it } from 'vitest'
import { getServices, getToken, isServiceOn } from '@internal/lib/session-token'
import { requestSignIn } from './request-sign-in'
import type { DevSignInApi } from './types'

function apiAnswering(data: unknown): DevSignInApi {
  return {
    listAccounts: async () => ({ data: { accounts: [] } }),
    signIn: async () => ({ data, response: new Response(null, { status: 200 }) }),
  }
}

describe('requestSignIn', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })

  it('stores the services the api reports, so an off service reads as off', async () => {
    const outcome = await requestSignIn(apiAnswering({ token: 't1', services: [] }), { email: 'a@x.io' })

    expect(outcome).toEqual({ kind: 'ok' })
    expect(getToken()).toBe('t1')
    expect(getServices()).toEqual([])
    expect(isServiceOn('files')).toBe(false)
  })

  it('leaves the services unknown when an older api does not report them', async () => {
    await requestSignIn(apiAnswering({ token: 't1' }), { email: 'a@x.io' })

    expect(getServices()).toBeUndefined()
    expect(isServiceOn('files')).toBe(true)
  })
})
