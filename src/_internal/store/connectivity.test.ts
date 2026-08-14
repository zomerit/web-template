import { beforeEach, describe, expect, it } from 'vitest'
import { ApiError } from '../lib/api-error'
import { useConnectivityStore } from './connectivity'

const ERROR = new ApiError('NETWORK_ERROR', "Can't reach the server", 'environmental')

describe('useConnectivityStore (RFC 0072 §5.2)', () => {
  beforeEach(() => {
    useConnectivityStore.setState({ down: false, lastError: null, lastAttemptAt: null, retryNonce: 0 })
  })

  it('flips down and records the error on apiFailed', () => {
    useConnectivityStore.getState().apiFailed(ERROR)
    const state = useConnectivityStore.getState()
    expect(state.down).toBe(true)
    expect(state.lastError).toBe(ERROR)
    expect(state.lastAttemptAt).not.toBeNull()
  })

  it('clears down and bumps retryNonce on apiRecovered', () => {
    useConnectivityStore.getState().apiFailed(ERROR)
    const nonceBefore = useConnectivityStore.getState().retryNonce

    useConnectivityStore.getState().apiRecovered()
    const state = useConnectivityStore.getState()
    expect(state.down).toBe(false)
    expect(state.lastError).toBeNull()
    expect(state.retryNonce).toBe(nonceBefore + 1)
  })

  it('apiRecovered is a no-op when already up', () => {
    useConnectivityStore.getState().apiRecovered()
    expect(useConnectivityStore.getState().retryNonce).toBe(0)
  })
})
