import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '@internal/contexts/ThemeContext'
import { UserMenu } from './UserMenu'

function renderMenu(labels?: { restart?: string }) {
  return render(
    <MemoryRouter>
      <ThemeProvider>
        <UserMenu
          identity={{ name: 'Ada', fallback: 'A' }}
          items={[{ label: 'Log off', destructive: true, onSelect: () => {} }]}
          labels={labels}
        />
      </ThemeProvider>
    </MemoryRouter>
  )
}

describe('UserMenu restart', () => {
  const original = window.location

  afterEach(() => {
    Object.defineProperty(window, 'location', { value: original, configurable: true })
  })

  it('reloads the whole app from the server', async () => {
    const reload = vi.fn()
    // jsdom's `location.reload` is not configurable, so the whole object is swapped.
    Object.defineProperty(window, 'location', { value: { ...original, reload }, configurable: true })
    renderMenu()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button'))

    await user.click(await screen.findByRole('menuitem', { name: 'Restart' }))

    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('sits above Log off', async () => {
    renderMenu({ restart: 'Neu starten' })
    const user = userEvent.setup()
    await user.click(screen.getByRole('button'))

    const items = (await screen.findAllByRole('menuitem')).map((el) => el.textContent)
    expect(items.indexOf('Neu starten')).toBe(items.indexOf('Log off') - 1)
  })
})

describe('UserMenu trigger name', () => {
  it('is "Account" when it shows only the avatar, not the initials', () => {
    renderMenu()
    expect(screen.getByRole('button', { name: 'Account' })).toBeTruthy()
  })

  it('is the visible name when it shows one', () => {
    render(
      <MemoryRouter>
        <ThemeProvider>
          <UserMenu identity={{ name: 'Ada', fallback: 'A' }} showName />
        </ThemeProvider>
      </MemoryRouter>
    )
    expect(screen.getByRole('button', { name: /Ada/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Account' })).toBeNull()
  })
})

// The test setup's `matchMedia` matches nothing, which is a phone.
describe('UserMenu theme on a phone', () => {
  afterEach(() => {
    localStorage.clear()
    document.documentElement.className = ''
  })

  it('shows its choices inside the menu, where a phone has room for them', async () => {
    renderMenu()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Account' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Theme' }))

    const theme = within(screen.getByRole('menu', { name: 'Account' })).getByRole('menu', { name: 'Theme' })
    const choices = [...within(theme).getAllByRole('menuitemradio'), within(theme).getByRole('menuitemcheckbox')]
    expect(choices.map((el) => el.textContent?.replace('✓', ''))).toEqual(['Light', 'Dark', 'System', 'High contrast'])

    await user.click(within(theme).getByRole('menuitemradio', { name: 'Dark' }))
    expect(document.documentElement).toHaveClass('dark')
    expect(screen.queryByRole('menu')).toBeNull()
  })
})

describe('UserMenu — Quick help anchor (RFC 0126 §8.2)', () => {
  it('names its trigger', () => {
    const { container } = renderMenu()
    expect(container.querySelector('[data-tour="user-menu"]')).not.toBeNull()
  })
})
