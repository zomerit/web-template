import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { TooltipProvider } from '@internal/ui'
import { fixtureTransport } from './fixture-transport'
import { PeoplePanel, type PeoplePanelProps } from './PeoplePanel'

const setup = (props: Partial<PeoplePanelProps> = {}, transport = fixtureTransport()) => {
  render(
    <TooltipProvider>
      <PeoplePanel transport={transport} inviteOnly={false} {...props} />
    </TooltipProvider>
  )
  return transport
}
const row = async (name: string) => screen.findByRole('button', { name })

describe('PeoplePanel', () => {
  it('lists people with their roles, status chips and the header counts', async () => {
    setup()
    expect(await row('Sam Rivera')).toBeInTheDocument()
    expect(screen.getByText('4 people · 1 invited · 1 suspended')).toBeInTheDocument()
    expect(screen.getByText('Invited')).toBeInTheDocument()
    expect(screen.getByText('Suspended')).toBeInTheDocument()
  })

  it('searches after a debounce', async () => {
    const transport = fixtureTransport()
    const list = vi.spyOn(transport, 'list')
    setup({}, transport)
    await row('Sam Rivera')
    await userEvent.type(screen.getByLabelText('Search people'), 'alex')
    await waitFor(() => expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'alex' })))
    expect(await row('Alex Chen')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sam Rivera' })).not.toBeInTheDocument()
  })

  it('loads more people on request', async () => {
    setup({}, fixtureTransport({ pageSize: 2 }))
    await row('Robin Ito')
    expect(screen.queryByRole('button', { name: 'Sam Rivera' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Load more' }))
    expect(await row('Sam Rivera')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument()
  })

  it('invites someone and shows a refusal inline', async () => {
    const transport = setup()
    await row('Sam Rivera')
    await userEvent.click(screen.getByRole('button', { name: 'Invite people' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText('Email'), 'sam@example.test')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send invitation' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('already in the app')

    await userEvent.tripleClick(within(dialog).getByLabelText('Email'))
    await userEvent.keyboard('fresh@example.test')
    expect(within(dialog).getByLabelText('Email')).toHaveValue('fresh@example.test')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send invitation' }))
    expect(await screen.findByRole('button', { name: 'fresh@example.test', hidden: true })).toBeInTheDocument()
    expect((await transport.list({})).people.some((p) => p.email === 'fresh@example.test')).toBe(true)
  })

  it('changes a role straight away and can undo it', async () => {
    const transport = setup()
    await userEvent.click(await row('Alex Chen'))
    const dialog = await screen.findByRole('dialog')
    const admin = await within(dialog).findByRole('checkbox', { name: 'Admin' })
    await userEvent.click(admin)
    await waitFor(async () =>
      expect((await transport.list({ q: 'alex' })).people[0].roles).toEqual(['finance', 'admin'])
    )
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Undo' }))
    await waitFor(async () => expect((await transport.list({ q: 'alex' })).people[0].roles).toEqual(['finance']))
  })

  it('asks before suspending, then restores', async () => {
    const transport = setup()
    await userEvent.click(await row('Alex Chen'))
    await userEvent.click(await screen.findByRole('button', { name: 'Suspend' }))
    const confirm = await screen.findByRole('alertdialog')
    expect(confirm).toHaveTextContent('lose access within 30 seconds')
    await userEvent.click(within(confirm).getByRole('button', { name: 'Suspend' }))
    await waitFor(async () => expect((await transport.list({ q: 'alex' })).people[0].status).toBe('suspended'))
    await userEvent.click(await screen.findByRole('button', { name: 'Restore' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Restore' }))
    await waitFor(async () => expect((await transport.list({ q: 'alex' })).people[0].status).toBe('active'))
  })

  it('read-only mode offers no invite, no role checkboxes and no actions', async () => {
    setup({ readOnly: true })
    expect(screen.queryByRole('button', { name: 'Invite people' })).not.toBeInTheDocument()
    await userEvent.click(await row('Alex Chen'))
    const dialog = await screen.findByRole('dialog')
    const checkbox = await within(dialog).findByRole('checkbox', { name: 'Admin' })
    expect(checkbox).toBeDisabled()
    expect(within(dialog).queryByRole('button', { name: 'Suspend' })).not.toBeInTheDocument()
  })
})
