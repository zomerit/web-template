import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../lib/api-error'
import { useConnectivityStore } from '../../store/connectivity'
import { ConnectivityGate } from './ConnectivityGate'

const ERROR = new ApiError('NETWORK_ERROR', "Can't reach the server", 'environmental')

describe('ConnectivityGate (RFC 0072 §5.2)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useConnectivityStore.setState({ down: false, lastError: null, lastAttemptAt: null, retryNonce: 0 })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('renders children when the api is up', () => {
    render(
      <ConnectivityGate>
        <div>page content</div>
      </ConnectivityGate>
    )
    expect(screen.getByText('page content')).toBeInTheDocument()
  })

  it('covers children with the takeover panel while down, and probes /api/health with backoff', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 503 }))
    vi.stubGlobal('fetch', fetchMock)

    useConnectivityStore.getState().apiFailed(ERROR)
    render(
      <ConnectivityGate>
        <div>page content</div>
      </ConnectivityGate>
    )

    expect(screen.getByText("Can't reach the server")).toBeInTheDocument()

    // First probe fires after the initial 1s delay.
    await vi.advanceTimersByTimeAsync(1000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith('/api/health')

    // Second probe backs off to 2s, not another 1s.
    await vi.advanceTimersByTimeAsync(1000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1000)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('backs off instead of hammering when the api flaps (health ok, page call still failing)', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    useConnectivityStore.getState().apiFailed(ERROR)
    render(
      <ConnectivityGate>
        <div>page content</div>
      </ConnectivityGate>
    )

    // Probe succeeds → gate clears → the page refetches and fails again straight away.
    await vi.advanceTimersByTimeAsync(1000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    act(() => useConnectivityStore.getState().apiFailed(ERROR))

    // The next probe waits 2s, not another 1s.
    await vi.advanceTimersByTimeAsync(1000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1000)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('clears down and stops probing once /api/health succeeds', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    useConnectivityStore.getState().apiFailed(ERROR)
    render(
      <ConnectivityGate>
        <div>page content</div>
      </ConnectivityGate>
    )

    await vi.advanceTimersByTimeAsync(1000)
    expect(useConnectivityStore.getState().down).toBe(false)
  })
  // An outage used to unmount the page, throwing away whatever the user had typed.
  it('keeps the page mounted through an outage, input included', () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 503 })))
    render(
      <ConnectivityGate>
        <input aria-label="Title" defaultValue="" />
      </ConnectivityGate>
    )
    const input = screen.getByRole('textbox', { name: 'Title' }) as HTMLInputElement
    input.value = 'half-written'

    act(() => useConnectivityStore.getState().apiFailed(ERROR))
    expect(screen.getByText("Can't reach the server")).toBeInTheDocument()

    act(() => useConnectivityStore.getState().apiRecovered())
    expect(screen.queryByText("Can't reach the server")).not.toBeInTheDocument()
    expect((screen.getByRole('textbox', { name: 'Title' }) as HTMLInputElement).value).toBe('half-written')
  })
})
