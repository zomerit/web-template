import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { act, useState } from 'react'
import { ApiError } from '../../lib/api-error'
import { useConnectivityStore } from '../../store/connectivity'
import { LayoutProvider } from './LayoutContext'
import { useNotification } from './notifications/use-notification'
import { Page } from './Page'

function renderPage(ui: React.ReactElement) {
  return render(
    <MemoryRouter>
      <LayoutProvider>{ui}</LayoutProvider>
    </MemoryRouter>
  )
}

describe('Page error slot (RFC 0072 §5.3)', () => {
  it('renders children when there is no error', () => {
    renderPage(
      <Page title="Plan">
        <div>plan content</div>
      </Page>
    )
    expect(screen.getByText('plan content')).toBeInTheDocument()
  })

  it('hides children and renders ErrorState when a string error is set', () => {
    renderPage(
      <Page title="Plan" error="Request failed (500)">
        <div>plan content</div>
      </Page>
    )
    expect(screen.queryByText('plan content')).not.toBeInTheDocument()
    expect(screen.getByText('Request failed (500)')).toBeInTheDocument()
  })

  it('reads .message off an ApiError', () => {
    const err = new ApiError('API_ERROR', 'Not found', 'page', undefined, 404)
    renderPage(
      <Page title="Plan" error={err}>
        <div>plan content</div>
      </Page>
    )
    expect(screen.getByText('Not found')).toBeInTheDocument()
  })

  it('fires onRetry from the error slot', async () => {
    const user = userEvent.setup()
    const onRetry = vi.fn()
    renderPage(
      <Page title="Plan" error="failed" onRetry={onRetry}>
        <div>plan content</div>
      </Page>
    )
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
  it('retries a failed load by itself when the api comes back', () => {
    const onRetry = vi.fn()
    const { rerender } = renderPage(
      <Page title="Plan" error="Can't reach the server" onRetry={onRetry}>
        <div>plan content</div>
      </Page>
    )

    act(() => useConnectivityStore.getState().apiFailed(new ApiError('NETWORK_ERROR', 'down', 'environmental')))
    act(() => useConnectivityStore.getState().apiRecovered())
    expect(onRetry).toHaveBeenCalledTimes(1)

    // A page that loaded fine has nothing to retry.
    rerender(
      <MemoryRouter>
        <LayoutProvider>
          <Page title="Plan" onRetry={onRetry}>
            <div>plan content</div>
          </Page>
        </LayoutProvider>
      </MemoryRouter>
    )
    act(() => useConnectivityStore.getState().apiFailed(new ApiError('NETWORK_ERROR', 'down', 'environmental')))
    act(() => useConnectivityStore.getState().apiRecovered())
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})

describe('Page notifications (RFC 0125)', () => {
  it('pins the notifications prop above the content', () => {
    renderPage(
      <Page title="Plan" notifications={[{ type: 'warning', title: 'Read only' }, false]}>
        <div>plan content</div>
      </Page>
    )
    const area = screen.getByRole('region', { name: 'Notifications' })
    expect(area).toHaveTextContent('Read only')
    // Pinned: in the notifications band, or the floating header at compact width — never in Main.
    expect(area.closest('[data-part="notifications"], [data-component="PageHeader"]')).not.toBeNull()
    expect(area.closest('[data-component="Main"]')).toBeNull()
  })

  it('shows notifications posted by a child hook', () => {
    function Child() {
      useNotification({ type: 'info', title: 'From child' })
      return <div>child</div>
    }
    renderPage(
      <Page title="Plan">
        <Child />
      </Page>
    )
    expect(screen.getByRole('region', { name: 'Notifications' })).toHaveTextContent('From child')
  })

  it('does not re-render Page when a child notification changes', () => {
    const renders = vi.fn()
    function Spy() {
      renders()
      return <span>stable</span>
    }
    function Child() {
      const [n, setN] = useState(0)
      useNotification({ type: 'info', title: `count ${n}` })
      return (
        <button type="button" onClick={() => setN(n + 1)}>
          bump
        </button>
      )
    }
    renderPage(
      <Page title="Plan">
        <Spy />
        <Child />
      </Page>
    )
    const before = renders.mock.calls.length
    act(() => screen.getByRole('button', { name: 'bump' }).click())
    expect(screen.getByRole('region', { name: 'Notifications' })).toHaveTextContent('count 1')
    expect(renders.mock.calls.length).toBe(before)
  })
})

describe('Page printable (RFC 0151 §4.3)', () => {
  it('adds Print to the actions, which prints', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {})
    renderPage(
      <Page title="Quote" printable>
        <div>quote</div>
      </Page>
    )
    // A secondary action: a button at regular width, inside the ⋯ menu at compact width.
    const button = screen.queryAllByRole('button', { name: 'Print' })[0]
    if (button) await userEvent.click(button)
    else {
      await userEvent.click(screen.getByRole('button', { name: 'More actions' }))
      await userEvent.click(await screen.findByRole('menuitem', { name: 'Print' }))
    }
    expect(print).toHaveBeenCalled()
    print.mockRestore()
  })

  it('has no Print action unless asked', () => {
    renderPage(
      <Page title="Plan">
        <div>plan</div>
      </Page>
    )
    expect(screen.queryByRole('button', { name: 'Print' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'More actions' })).toBeNull()
  })
})
