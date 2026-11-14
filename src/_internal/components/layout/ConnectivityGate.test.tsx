import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../lib/api-error'
import { readUpgradeNotice } from '../../lib/upgrade-notice'
import { useConnectivityStore } from '../../store/connectivity'
import { ConnectivityGate } from './ConnectivityGate'

// Its own request, kept out of the `fetch` stubs below so they count health probes only.
vi.mock('../../lib/upgrade-notice', () => ({ readUpgradeNotice: vi.fn() }))

const ERROR = new ApiError('NETWORK_ERROR', "Can't reach the server", 'environmental')

describe('ConnectivityGate (RFC 0072 §5.2)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.mocked(readUpgradeNotice).mockReset().mockResolvedValue(false)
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

    // First probe fires after the initial 1s delay — before the panel shows.
    await vi.advanceTimersByTimeAsync(1000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith('/api/health')
    expect(screen.queryByText('Reconnecting…')).not.toBeInTheDocument()

    await act(() => vi.advanceTimersByTimeAsync(500))
    expect(screen.getByText('Reconnecting…')).toBeInTheDocument()

    // Second probe backs off to 2s, not another 1s.
    await vi.advanceTimersByTimeAsync(1000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(500)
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

  // Parallel calls: one failing while a sibling still gets answered used to flash the panel.
  it('does not flash the panel when another call recovers the api within the grace period', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 503 })))
    render(
      <ConnectivityGate>
        <div>page content</div>
      </ConnectivityGate>
    )

    act(() => useConnectivityStore.getState().apiFailed(ERROR))
    await act(() => vi.advanceTimersByTimeAsync(800))
    expect(screen.queryByText('Reconnecting…')).not.toBeInTheDocument()
    act(() => useConnectivityStore.getState().apiRecovered())
    await act(() => vi.advanceTimersByTimeAsync(2000))
    expect(screen.queryByText('Reconnecting…')).not.toBeInTheDocument()
  })

  // An outage used to unmount the page, throwing away whatever the user had typed.
  it('keeps the page mounted through an outage, input included', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 503 })))
    render(
      <ConnectivityGate>
        <input aria-label="Title" defaultValue="" />
      </ConnectivityGate>
    )
    const input = screen.getByRole('textbox', { name: 'Title' }) as HTMLInputElement
    input.value = 'half-written'

    act(() => useConnectivityStore.getState().apiFailed(ERROR))
    await act(() => vi.advanceTimersByTimeAsync(1500))
    expect(screen.getByText('Reconnecting…')).toBeInTheDocument()

    act(() => useConnectivityStore.getState().apiRecovered())
    expect(screen.queryByText('Reconnecting…')).not.toBeInTheDocument()
    expect((screen.getByRole('textbox', { name: 'Title' }) as HTMLInputElement).value).toBe('half-written')
  })

  describe('while a publish says it is replacing the server', () => {
    it('says the app is updating instead of guessing', async () => {
      vi.mocked(readUpgradeNotice).mockResolvedValue(true)
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 503 })))
      render(
        <ConnectivityGate>
          <div>page content</div>
        </ConnectivityGate>
      )

      act(() => useConnectivityStore.getState().apiFailed(ERROR))
      await act(() => vi.advanceTimersByTimeAsync(1500))
      expect(screen.getByText('Updating…')).toBeInTheDocument()
      expect(screen.getByText(/A new version is being installed/)).toBeInTheDocument()
      expect(screen.queryByText('Reconnecting…')).not.toBeInTheDocument()
    })

    it('never shows over an api that answers', async () => {
      vi.mocked(readUpgradeNotice).mockResolvedValue(true)
      render(
        <ConnectivityGate>
          <div>page content</div>
        </ConnectivityGate>
      )

      await act(() => vi.advanceTimersByTimeAsync(5000))
      expect(readUpgradeNotice).not.toHaveBeenCalled()
      expect(screen.queryByText('Updating…')).not.toBeInTheDocument()
    })

    // The stuck case: the notice was never removed, but the server is back.
    it('clears the moment the api answers, though the notice is still there', async () => {
      vi.mocked(readUpgradeNotice).mockResolvedValue(true)
      const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 503 }))
      vi.stubGlobal('fetch', fetchMock)
      render(
        <ConnectivityGate>
          <div>page content</div>
        </ConnectivityGate>
      )

      act(() => useConnectivityStore.getState().apiFailed(ERROR))
      await act(() => vi.advanceTimersByTimeAsync(1500))
      expect(screen.getByText('Updating…')).toBeInTheDocument()

      fetchMock.mockResolvedValue(new Response(null, { status: 200 }))
      await act(() => vi.advanceTimersByTimeAsync(2000))
      expect(useConnectivityStore.getState().down).toBe(false)
      expect(screen.queryByText('Updating…')).not.toBeInTheDocument()

      // A later outage with no notice is an outage again, not an update.
      vi.mocked(readUpgradeNotice).mockResolvedValue(false)
      fetchMock.mockResolvedValue(new Response(null, { status: 503 }))
      act(() => useConnectivityStore.getState().apiFailed(ERROR))
      await act(() => vi.advanceTimersByTimeAsync(1500))
      expect(screen.getByText('Reconnecting…')).toBeInTheDocument()
    })

    it('goes back to "Reconnecting…" when the notice is withdrawn before the api is back', async () => {
      vi.mocked(readUpgradeNotice).mockResolvedValue(true)
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 503 })))
      render(
        <ConnectivityGate>
          <div>page content</div>
        </ConnectivityGate>
      )

      act(() => useConnectivityStore.getState().apiFailed(ERROR))
      await act(() => vi.advanceTimersByTimeAsync(1500))
      expect(screen.getByText('Updating…')).toBeInTheDocument()

      vi.mocked(readUpgradeNotice).mockResolvedValue(false)
      await act(() => vi.advanceTimersByTimeAsync(2000))
      expect(screen.getByText('Reconnecting…')).toBeInTheDocument()
    })
  })
})
