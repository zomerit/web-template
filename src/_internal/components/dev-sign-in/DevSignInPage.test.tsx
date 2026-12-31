import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getDevUser, resetFrameKeyForTests } from '@internal/lib/session-token'
import { DevSignInPage } from './DevSignInPage'
import type { DevAccount, DevSignInApi } from './types'

function account(n: number, extra: Partial<DevAccount> = {}): DevAccount {
  return { id: `a${n}`, email: `user${n}@example.test`, firstName: null, lastName: null, ...extra }
}

function api(signIn: DevSignInApi['signIn'] = async () => ({ data: { token: 'jwt' } })): DevSignInApi {
  return { listAccounts: async () => ({ data: { accounts: [] } }), signIn: vi.fn(signIn) }
}

beforeEach(() => {
  vi.stubEnv('VITE_DEV_BYPASS_AUTH', 'true')
  sessionStorage.clear()
  localStorage.clear()
  window.name = 'preview-b'
  resetFrameKeyForTests()
})

afterEach(() => {
  vi.unstubAllEnvs()
  window.name = ''
  resetFrameKeyForTests()
})

describe('DevSignInPage', () => {
  it('offers you first, then the test users, then a new one — and never a password', () => {
    render(
      <DevSignInPage
        api={api()}
        defaultEmail="owner@example.com"
        lastUsed="user2@example.test"
        accounts={[account(1, { firstName: 'Alice' }), account(2)]}
        onSignedIn={() => {}}
      />
    )
    expect(screen.getByRole('button', { name: 'Continue as you' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Alice/ })).toHaveTextContent('user1@example.test')
    expect(screen.getByRole('button', { name: /user2@example.test/ })).toHaveTextContent('Last used')
    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveValue('user3@example.test')
    expect(document.querySelector('input[type="password"]')).toBeNull()
  })

  it('shows a filter only for a long list', () => {
    const { rerender } = render(
      <DevSignInPage api={api()} accounts={Array.from({ length: 8 }, (_, i) => account(i))} onSignedIn={() => {}} />
    )
    expect(screen.queryByRole('textbox', { name: 'Filter test users' })).toBeNull()
    rerender(
      <DevSignInPage api={api()} accounts={Array.from({ length: 9 }, (_, i) => account(i))} onSignedIn={() => {}} />
    )
    fireEvent.change(screen.getByRole('textbox', { name: 'Filter test users' }), { target: { value: 'user4' } })
    expect(screen.getAllByRole('button', { name: /user\d@example.test/ })).toHaveLength(1)
  })

  it('still offers you and a new user when the list could not load', () => {
    render(
      <DevSignInPage api={api()} defaultEmail="owner@example.com" accountsError="HTTP 404" onSignedIn={() => {}} />
    )
    expect(screen.getByText(/Couldn't load test users/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create and sign in' })).toBeInTheDocument()
  })

  it('signs in, storing the session for this frame and who it is', async () => {
    const onSignedIn = vi.fn()
    render(<DevSignInPage api={api()} accounts={[account(1)]} onSignedIn={onSignedIn} />)
    fireEvent.click(screen.getByRole('button', { name: /user1@example.test/ }))
    await waitFor(() => expect(onSignedIn).toHaveBeenCalled())
    expect(sessionStorage.getItem('token@preview-b')).toBe('jwt')
    expect(getDevUser()).toBe('user1@example.test')
    expect(screen.queryByText('jwt')).toBeNull()
  })

  it('creates a named test user', async () => {
    const client = api()
    render(<DevSignInPage api={client} accounts={[]} onSignedIn={() => {}} />)
    fireEvent.change(screen.getByRole('textbox', { name: 'First name' }), { target: { value: 'Bob' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create and sign in' }))
    await waitFor(() =>
      expect(client.signIn).toHaveBeenCalledWith({ email: 'user1@example.test', firstName: 'Bob', lastName: undefined })
    )
  })

  it('names an invited person’s account from the invitation, and no one else’s (RFC 0156)', async () => {
    const client = api(async () => ({ error: { status: 401, message: 'stay on the page' } }))
    const people = [
      account(1, { firstName: 'Jan', lastName: 'de Vries', status: 'invited' }),
      account(2, { firstName: 'Alice' }),
    ]
    render(<DevSignInPage api={client} accounts={people} onSignedIn={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: /Jan de Vries/ }))
    await screen.findByRole('alert')
    expect(client.signIn).toHaveBeenLastCalledWith({
      email: 'user1@example.test',
      firstName: 'Jan',
      lastName: 'de Vries',
    })
    fireEvent.click(screen.getByRole('button', { name: /Alice/ }))
    await waitFor(() => expect(client.signIn).toHaveBeenLastCalledWith({ email: 'user2@example.test' }))
  })

  it('lists each test user’s roles (RFC 0112 §11)', () => {
    render(<DevSignInPage api={api()} accounts={[account(1, { roles: ['Finance', 'User'] })]} onSignedIn={() => {}} />)
    expect(screen.getByRole('button', { name: /user1@example.test/ })).toHaveTextContent('Finance, User')
  })

  it('offers no role choice when the app has no access model', () => {
    render(<DevSignInPage api={api()} accounts={[]} onSignedIn={() => {}} />)
    expect(screen.queryByRole('combobox', { name: 'Role' })).toBeNull()
  })

  it('creates a new test user into a chosen role', async () => {
    const client = api()
    render(
      <DevSignInPage
        api={client}
        accounts={[]}
        roleChoices={[
          { key: 'finance', name: 'Finance' },
          { key: 'contractor', name: 'Contractor' },
        ]}
        onSignedIn={() => {}}
      />
    )
    await userEvent.click(screen.getByRole('combobox', { name: 'Role' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Finance' }))
    await userEvent.click(screen.getByRole('button', { name: 'Create and sign in' }))
    await waitFor(() => expect(client.signIn).toHaveBeenCalledWith(expect.objectContaining({ roleKey: 'finance' })))
  })

  it('keeps the page up with the reason when the api refuses', async () => {
    const onSignedIn = vi.fn()
    const refusing = api(async () => ({ error: { status: 401, message: 'Unauthorized' } }))
    render(<DevSignInPage api={refusing} accounts={[account(1)]} onSignedIn={onSignedIn} />)
    fireEvent.click(screen.getByRole('button', { name: /user1@example.test/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't sign in as user1@example.test")
    expect(onSignedIn).not.toHaveBeenCalled()
  })
})
