import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '@internal/contexts/ThemeContext'
import { UserMenu } from './UserMenu'
import { UserMenuBuild } from './UserMenuBuild'

// Typed with the parameter so the asserted `mock.calls[0][0]` is a string, not `never`.
const writeText = vi.fn(async (_text: string) => {})

function renderMenu(details?: Record<string, string | null | undefined>) {
  return render(
    <MemoryRouter>
      <ThemeProvider>
        <UserMenu
          identity={{ name: 'Ada', fallback: 'A' }}
          items={[{ label: 'Log off', destructive: true, onSelect: () => {} }]}
          footer={<UserMenuBuild details={details} />}
        />
      </ThemeProvider>
    </MemoryRouter>
  )
}

/** jsdom's `navigator.clipboard` is getter-only, and userEvent installs its own — so the
 *  stub goes in after `setup()`, by definition rather than assignment. */
function installClipboard(fn: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: fn }, configurable: true })
}

async function openMenu() {
  const user = userEvent.setup()
  installClipboard(writeText)
  await user.click(screen.getByRole('button'))
  return user
}

describe('UserMenuBuild', () => {
  beforeEach(() => {
    writeText.mockClear()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('shows the build as the last line of the menu', async () => {
    renderMenu()
    await openMenu()

    // No VITE_APP_VERSION under test — the same state a dev server is in.
    expect(await screen.findByText(/^Version: dev$/)).toBeTruthy()
  })

  it('copies a diagnostic blob including the app-supplied details', async () => {
    renderMenu({ API: '1.4.0', Project: 'acme' })
    const user = await openMenu()

    await user.click(await screen.findByText(/^Version: dev$/))

    expect(writeText).toHaveBeenCalledTimes(1)
    const blob = writeText.mock.calls[0][0]
    expect(blob).toContain('Version: dev')
    expect(blob).toContain('API: 1.4.0')
    expect(blob).toContain('Project: acme')
    expect(blob).toContain('Browser: ')
  })

  it('drops an empty detail rather than copying a blank line', async () => {
    renderMenu({ API: '1.4.0', Project: '' })
    const user = await openMenu()

    await user.click(await screen.findByText(/^Version: dev$/))

    const blob = writeText.mock.calls[0][0]
    expect(blob).not.toContain('Project:')
  })

  it('confirms the copy without closing the menu', async () => {
    renderMenu()
    const user = await openMenu()

    await user.click(await screen.findByText(/^Version: dev$/))

    expect(await screen.findByText('Copied')).toBeTruthy()
  })

  it('survives a browser that refuses the clipboard', async () => {
    renderMenu()
    const user = await openMenu()
    installClipboard(async () => {
      throw new Error('denied')
    })

    await user.click(await screen.findByText(/^Version: dev$/))

    // The tick still shows: the build id is on screen either way, and a failed copy is not
    // worth an error state in an account menu.
    expect(await screen.findByText('Copied')).toBeTruthy()
  })

  it('shows a published build as a short sha but copies it in full', async () => {
    const sha = '3282191a0f5c7e9b2d4a6c8e0f1a3b5c7d9e1f20'
    vi.stubEnv('VITE_APP_VERSION', sha)
    renderMenu()
    const user = await openMenu()

    await user.click(await screen.findByText(/^Version: 3282191$/))

    expect(writeText.mock.calls[0][0]).toContain(`Version: ${sha}`)
  })
})
