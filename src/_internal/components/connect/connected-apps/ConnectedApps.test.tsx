import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { TooltipProvider } from '@internal/ui'
import { fixtureConnectTransport } from '../fixture-transport'
import { ConnectedApps } from './ConnectedApps'

/** The fixture with every method spied on, so a test can ask what was called. */
function spied<T extends object>(transport: T): T {
  for (const key of Object.keys(transport)) vi.spyOn(transport, key as never)
  return transport
}


const setup = (transport = spied(fixtureConnectTransport())) => {
  render(
    <TooltipProvider>
      <ConnectedApps transport={transport} renderDetail={(c) => <p>detail of {c.name}</p>} />
    </TooltipProvider>
  )
  return transport
}

describe('ConnectedApps', () => {
  it('shows the address and each connection, with the app’s own detail', async () => {
    setup()
    expect(await screen.findByDisplayValue('https://mcp.tasks.test/mcp')).toBeInTheDocument()
    expect(screen.getByText('Use Tasks from the AI assistant you already have.')).toBeInTheDocument()
    expect(screen.getByText('Claude')).toBeInTheDocument()
    expect(screen.getByText('detail of Claude')).toBeInTheDocument()
  })

  it('disconnects after asking', async () => {
    const transport = setup()
    await userEvent.click(await screen.findByRole('button', { name: 'Disconnect' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getByText("End Claude's access?")).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Disconnect' }))
    expect(transport.end).toHaveBeenCalledWith('g1')
    expect(await screen.findByText('No connected apps yet.')).toBeInTheDocument()
  })

  it('makes a personal token and shows it once', async () => {
    const transport = setup()
    await userEvent.click(await screen.findByRole('button', { name: 'New personal token' }))
    await userEvent.type(await screen.findByRole('textbox', { name: 'Name' }), 'laptop')
    await userEvent.click(screen.getByRole('button', { name: 'Create token' }))
    expect(transport.createPersonalToken).toHaveBeenCalledWith({ name: 'laptop', scopes: ['read', 'write'], expiresInDays: 90 })
    expect(await screen.findByDisplayValue('tsk_pat_secret')).toBeInTheDocument()
    expect(screen.getByText(/won't be shown again/)).toBeInTheDocument()
  })

  it('explains how to add the address per client', async () => {
    setup()
    await userEvent.click(await screen.findByRole('button', { name: 'How to add it' }))
    expect(await screen.findByText(/In Claude, add a custom connector and paste https:\/\/mcp.tasks.test\/mcp/)).toBeInTheDocument()
  })
})
