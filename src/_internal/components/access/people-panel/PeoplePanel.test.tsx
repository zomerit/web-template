import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { TooltipProvider } from '@internal/ui'
import { LayoutProvider, useLayout } from '../../layout/LayoutContext'
import { fixtureTransport } from './fixture-transport'
import { PeoplePanel, type PeoplePanelProps } from './PeoplePanel'

/** Stands in for the Layout's aside: its title and whatever the panel pushed into it, while open. */
function AsideProbe() {
  const { asideContent, asideTitle, isAsideOpen } = useLayout()
  return isAsideOpen ? (
    <aside aria-label="Detail panel">
      <h2>{asideTitle}</h2>
      {asideContent}
    </aside>
  ) : null
}

const setup = (props: Partial<PeoplePanelProps> = {}, transport = fixtureTransport()) => {
  render(
    <MemoryRouter>
      <TooltipProvider>
        <LayoutProvider>
          <PeoplePanel transport={transport} inviteOnly={false} {...props} />
          <AsideProbe />
        </LayoutProvider>
      </TooltipProvider>
    </MemoryRouter>
  )
  return transport
}
const row = async (name: string) => screen.findByRole('row', { name })
const open = async (name: string) => {
  await userEvent.click(await row(name))
  const aside = await screen.findByRole('complementary', { name: 'Detail panel' })
  await within(aside).findByRole('heading', { name, level: 2 })
  return aside
}

describe('PeoplePanel', () => {
  it('lists people with their roles, status chips, join dates and the header counts', async () => {
    setup()
    const sam = await row('Sam Rivera')
    expect(screen.getByText('4 people · 1 invited · 1 suspended')).toBeInTheDocument()
    expect(screen.getByText('Invited')).toBeInTheDocument()
    expect(screen.getByText('Suspended')).toBeInTheDocument()
    const joined = new Date(Date.UTC(2026, 0, 2)).toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
    expect(within(sam).getByText(joined)).toBeInTheDocument()
  })

  it('shows placeholders in the role and status filters while nothing is picked', async () => {
    setup()
    await row('Sam Rivera')
    expect(screen.getByRole('combobox', { name: 'Role' })).toHaveTextContent('Any role')
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent('Any status')
  })

  it('searches after a debounce', async () => {
    const transport = fixtureTransport()
    const list = vi.spyOn(transport, 'list')
    setup({}, transport)
    await row('Sam Rivera')
    await userEvent.type(screen.getByLabelText('Search people'), 'alex')
    await waitFor(() => expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'alex' })))
    expect(await row('Alex Chen')).toBeInTheDocument()
    expect(screen.queryByRole('row', { name: 'Sam Rivera' })).not.toBeInTheDocument()
  })

  it('loads more people on request', async () => {
    setup({}, fixtureTransport({ pageSize: 2 }))
    await row('Robin Ito')
    expect(screen.queryByRole('row', { name: 'Sam Rivera' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Load more' }))
    expect(await row('Sam Rivera')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument()
  })

  it('opens the selected person in the aside, and closes it on a second click', async () => {
    setup()
    const aside = await open('Alex Chen')
    expect(within(aside).getByText('alex@example.test')).toBeInTheDocument()
    expect(await row('Alex Chen')).toHaveAttribute('aria-selected', 'true')
    await userEvent.click(await row('Alex Chen'))
    await waitFor(() => expect(screen.queryByRole('complementary', { name: 'Detail panel' })).not.toBeInTheDocument())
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
    expect(await screen.findByRole('row', { name: 'fresh@example.test', hidden: true })).toBeInTheDocument()
    expect((await transport.list({})).people.some((p) => p.email === 'fresh@example.test')).toBe(true)
  })

  it('asks for a first and a last name, and sends the full name too (RFC 0156)', async () => {
    const transport = fixtureTransport()
    const invite = vi.spyOn(transport, 'invite')
    setup({}, transport)
    await row('Sam Rivera')
    await userEvent.click(screen.getByRole('button', { name: 'Invite people' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText('First name'), 'Jan Willem')
    await userEvent.type(within(dialog).getByLabelText('Last name'), ' de Vries ')
    await userEvent.type(within(dialog).getByLabelText('Email'), 'jw@example.test')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send invitation' }))
    expect(await screen.findByRole('row', { name: 'Jan Willem de Vries', hidden: true })).toBeInTheDocument()
    expect(invite).toHaveBeenCalledWith({
      email: 'jw@example.test',
      firstName: 'Jan Willem',
      lastName: 'de Vries',
      name: 'Jan Willem de Vries',
      roleKey: 'user',
    })
  })

  it('leaves Invite to the page when the dialog is opened from outside', async () => {
    const onInviteOpenChange = vi.fn()
    setup({ inviteOpen: true, onInviteOpenChange })
    // The open dialog hides the page behind it from the accessibility tree.
    await screen.findByRole('row', { name: 'Sam Rivera', hidden: true })
    expect(screen.queryByRole('button', { name: 'Invite people' })).not.toBeInTheDocument()
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })

  it('changes a role straight away and can undo it', async () => {
    const transport = setup()
    const aside = await open('Alex Chen')
    const admin = await within(aside).findByRole('checkbox', { name: 'Admin' })
    await userEvent.click(admin)
    await waitFor(async () =>
      expect((await transport.list({ q: 'alex' })).people[0].roles).toEqual(['finance', 'admin'])
    )
    await userEvent.click(await within(aside).findByRole('button', { name: 'Undo' }))
    await waitFor(async () => expect((await transport.list({ q: 'alex' })).people[0].roles).toEqual(['finance']))
  })

  it('asks before suspending, then restores', async () => {
    const transport = setup()
    const aside = await open('Alex Chen')
    await userEvent.click(await within(aside).findByRole('button', { name: 'Suspend' }))
    const confirm = await screen.findByRole('alertdialog')
    expect(confirm).toHaveTextContent('lose access within 30 seconds')
    await userEvent.click(within(confirm).getByRole('button', { name: 'Suspend' }))
    await waitFor(async () => expect((await transport.list({ q: 'alex' })).people[0].status).toBe('suspended'))
    await userEvent.click(await within(aside).findByRole('button', { name: 'Restore' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Restore' }))
    await waitFor(async () => expect((await transport.list({ q: 'alex' })).people[0].status).toBe('active'))
  })

  it('asks before deleting, then removes the person and closes the aside', async () => {
    const transport = setup()
    const aside = await open('Alex Chen')
    await userEvent.click(await within(aside).findByRole('button', { name: 'Delete' }))
    const confirm = await screen.findByRole('alertdialog')
    expect(confirm).toHaveTextContent('can’t be undone')
    await userEvent.click(within(confirm).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.queryByRole('row', { name: 'Alex Chen' })).not.toBeInTheDocument())
    expect(screen.queryByRole('complementary', { name: 'Detail panel' })).not.toBeInTheDocument()
    expect((await transport.list({ q: 'alex' })).people).toEqual([])
  })

  it('read-only mode offers no invite, no role checkboxes and no actions', async () => {
    setup({ readOnly: true })
    expect(screen.queryByRole('button', { name: 'Invite people' })).not.toBeInTheDocument()
    const aside = await open('Alex Chen')
    const checkbox = await within(aside).findByRole('checkbox', { name: 'Admin' })
    expect(checkbox).toBeDisabled()
    expect(within(aside).queryByRole('button', { name: 'Suspend' })).not.toBeInTheDocument()
    expect(within(aside).queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
  })
})
