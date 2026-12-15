import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { fixtureConnectTransport } from '../fixture-transport'
import { ConnectConsentPage } from './ConnectConsentPage'

/** The fixture with every method spied on, so a test can ask what was called. */
function spied<T extends object>(transport: T): T {
  for (const key of Object.keys(transport)) vi.spyOn(transport, key as never)
  return transport
}


const setup = (transport = spied(fixtureConnectTransport())) => {
  const navigate = vi.fn()
  render(
    <MemoryRouter initialEntries={['/connect/req-1']}>
      <Routes>
        <Route path="/connect/:requestId" element={<ConnectConsentPage transport={transport} navigate={navigate} />} />
      </Routes>
    </MemoryRouter>
  )
  return { transport, navigate }
}

describe('ConnectConsentPage', () => {
  it('names the client, where it comes from and where it sends you back', async () => {
    const { transport } = setup()
    expect(await screen.findByRole('heading', { name: 'Claude wants to use your Tasks' })).toBeInTheDocument()
    expect(screen.getByText('client published at claude.ai · sends you back to claude.ai')).toBeInTheDocument()
    expect(screen.getByText("It can't delete anything.")).toBeInTheDocument()
    expect(transport.request).toHaveBeenCalledWith('req-1')
  })

  it('allows the scopes the person leaves ticked, then follows the redirect', async () => {
    const { transport, navigate } = setup()
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Change your tasks' }))
    await userEvent.click(screen.getByRole('button', { name: 'Allow' }))
    expect(transport.approve).toHaveBeenCalledWith('req-1', ['read'])
    expect(navigate).toHaveBeenCalledWith('https://claude.ai/cb?code=c&scopes=read')
  })

  it('cancels', async () => {
    const { transport, navigate } = setup()
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(transport.deny).toHaveBeenCalledWith('req-1')
    expect(navigate).toHaveBeenCalledWith('https://claude.ai/cb?error=access_denied')
  })

  it('refuses to allow nothing', async () => {
    const { transport } = setup()
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Read your tasks' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Change your tasks' }))
    await userEvent.click(screen.getByRole('button', { name: 'Allow' }))
    expect(await screen.findByText('Allow at least one thing, or cancel.')).toBeInTheDocument()
    expect(transport.approve).not.toHaveBeenCalled()
  })

  it('warns about an app on this computer', async () => {
    setup(spied(fixtureConnectTransport({ request: { redirect: { host: 'localhost', local: true } } })))
    expect(await screen.findByText(/sends you back to an app on this computer/)).toBeInTheDocument()
    expect(screen.getByText(/This connects an app running on this computer/)).toBeInTheDocument()
  })

  it('offers no buttons once the request was answered', async () => {
    setup(spied(fixtureConnectTransport({ request: { decided: true } })))
    expect(await screen.findByText(/already answered/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Allow' })).not.toBeInTheDocument()
  })
})
