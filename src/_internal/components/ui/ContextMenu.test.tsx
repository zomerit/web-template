import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from './ContextMenu'

const originalMatchMedia = window.matchMedia
afterEach(() => {
  window.matchMedia = originalMatchMedia
})

function openRowMenu() {
  const onMove = vi.fn()
  render(
    <ContextMenu>
      <ContextMenuTrigger>Invoice 12</ContextMenuTrigger>
      <ContextMenuContent aria-label="Invoice">
        <ContextMenuItem>Rename</ContextMenuItem>
        <ContextMenuSub>
          <ContextMenuSubTrigger>Move to</ContextMenuSubTrigger>
          <ContextMenuSubContent>
            <ContextMenuItem onSelect={() => onMove('paid')}>Paid</ContextMenuItem>
            <ContextMenuItem onSelect={() => onMove('archive')}>Archive</ContextMenuItem>
          </ContextMenuSubContent>
        </ContextMenuSub>
      </ContextMenuContent>
    </ContextMenu>
  )
  fireEvent.contextMenu(screen.getByText('Invoice 12'))
  return { user: userEvent.setup(), onMove }
}

const item = (name: string) => screen.getByRole('menuitem', { name })
const menu = (name: string) => screen.getByRole('menu', { name })

// The behaviour itself is the one `DropdownMenu.test.tsx` covers; both menus share it.
describe('a ContextMenu submenu', () => {
  it('opens in place on a phone, under its row', async () => {
    const { user, onMove } = openRowMenu()
    await user.click(item('Move to'))
    expect(menu('Invoice')).toContainElement(menu('Move to'))
    expect(item('Move to').nextElementSibling).toBe(menu('Move to'))

    await user.click(item('Archive'))
    expect(onMove).toHaveBeenCalledExactlyOnceWith('archive')
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('keeps its keys on a phone', async () => {
    const { user } = openRowMenu()
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowRight}')
    expect(item('Paid')).toHaveFocus()

    await user.keyboard('{ArrowLeft}')
    expect(screen.queryByRole('menu', { name: 'Move to' })).toBeNull()
    expect(item('Move to')).toHaveFocus()
  })

  it('opens beside its menu from 768px up', async () => {
    window.matchMedia = ((media: string) => ({
      matches: media === '(min-width: 768px)',
      media,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia
    const { user } = openRowMenu()
    await user.click(item('Move to'))

    expect(menu('Invoice')).not.toContainElement(menu('Move to'))
    expect(menu('Move to')).toHaveAttribute('data-side', 'right')
  })
})
