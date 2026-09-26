import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_KEY__TOKEN } from '@internal/constants'
import { resetFrameKeyForTests, setDevUser, setToken } from '@internal/lib/session-token'
import { DevUserBadge } from './DevUserBadge'

beforeEach(() => {
  vi.stubEnv('VITE_DEV_BYPASS_AUTH', 'true')
  sessionStorage.clear()
  localStorage.clear()
  resetFrameKeyForTests()
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('DevUserBadge', () => {
  it('shows who a dev sign-in tab is signed in as', () => {
    setToken('jwt')
    setDevUser('alice@example.test')
    render(<DevUserBadge />)
    expect(screen.getByRole('button', { name: 'Signed in as alice@example.test (test user)' })).toBeInTheDocument()
  })

  it('stays away from the old bypass, which writes only localStorage', () => {
    localStorage.setItem(STORAGE_KEY__TOKEN, 'jwt')
    const { container } = render(<DevUserBadge />)
    expect(container).toBeEmptyDOMElement()
  })

  it('hides under a test driver', () => {
    setToken('jwt')
    setDevUser('alice@example.test')
    vi.stubGlobal('navigator', { ...navigator, webdriver: true })
    const { container } = render(<DevUserBadge />)
    expect(container).toBeEmptyDOMElement()
  })
})
