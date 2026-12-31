import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode, type ComponentProps } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from './DropdownMenu'

const direction = vi.hoisted(() => ({ current: 'ltr' as 'ltr' | 'rtl' }))
vi.mock('@internal/lib', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@internal/lib')>()),
  useDirection: () => direction.current,
}))

const originalMatchMedia = window.matchMedia

/** The test setup's `matchMedia` matches nothing, which is a phone. This is a desktop. */
function useDesktop() {
  const matching = ['(min-width: 768px)', '(min-height: 600px)', '(pointer: fine)', '(hover: hover)']
  window.matchMedia = ((media: string) => ({
    matches: matching.includes(media),
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia
}

afterEach(() => {
  window.matchMedia = originalMatchMedia
  direction.current = 'ltr'
})

const onPick = vi.fn()
beforeEach(() => onPick.mockClear())

type Parts = {
  sub?: Omit<ComponentProps<typeof DropdownMenuSub>, 'children'>
  row?: Omit<ComponentProps<typeof DropdownMenuSubTrigger>, 'children'>
  choices?: Omit<ComponentProps<typeof DropdownMenuSubContent>, 'children'>
}

/** Rename · Export as (Word, off · PDF · Image (PNG)) · Delete */
async function openFileMenu({ sub, row, choices }: Parts = {}) {
  render(
    <DropdownMenu>
      <DropdownMenuTrigger>File</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem>Rename</DropdownMenuItem>
        <DropdownMenuSub {...sub}>
          <DropdownMenuSubTrigger {...row}>Export as</DropdownMenuSubTrigger>
          <DropdownMenuSubContent {...choices}>
            <DropdownMenuItem disabled>Word</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onPick('pdf')}>PDF</DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>Image</DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuItem onSelect={() => onPick('png')}>PNG</DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuItem>Delete</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>,
    { wrapper: StrictMode }
  )
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'File' }))
  return user
}

/** From the menu as it opens, down to the row "Export as". */
const TO_ROW = '{ArrowDown}{ArrowDown}'

const item = (name: string) => screen.getByRole('menuitem', { name })
const menu = (name: string) => screen.getByRole('menu', { name })
const queryMenu = (name: string) => screen.queryByRole('menu', { name })

describe('a DropdownMenu submenu on a phone', () => {
  it('opens in place: a tap puts the choices in the menu itself, right under their row', async () => {
    const user = await openFileMenu()
    expect(item('Export as')).toHaveAttribute('aria-haspopup', 'menu')
    expect(item('Export as')).toHaveAttribute('aria-expanded', 'false')
    expect(queryMenu('Export as')).toBeNull()

    await user.click(item('Export as'))

    expect(item('Export as')).toHaveAttribute('aria-expanded', 'true')
    expect(item('Export as')).toHaveAttribute('aria-controls', menu('Export as').id)
    expect(menu('File')).toContainElement(menu('Export as'))
    expect(item('Export as').nextElementSibling).toBe(menu('Export as'))
    expect(within(menu('Export as')).getByRole('menuitem', { name: 'PDF' })).toBeInTheDocument()

    await user.click(item('Export as'))
    expect(queryMenu('Export as')).toBeNull()
    expect(menu('File')).toBeInTheDocument()
  })

  it('closes with the whole menu when a choice is picked, and is closed the next time', async () => {
    const user = await openFileMenu()
    await user.click(item('Export as'))
    await user.click(item('PDF'))

    expect(onPick).toHaveBeenCalledExactlyOnceWith('pdf')
    expect(screen.queryByRole('menu')).toBeNull()

    await user.click(screen.getByRole('button', { name: 'File' }))
    expect(queryMenu('Export as')).toBeNull()
  })

  it.each([
    ['Enter', '{Enter}'],
    ['Space', ' '],
    ['the forward arrow', '{ArrowRight}'],
  ])('opens on the first choice that is on with %s', async (_, key) => {
    const user = await openFileMenu()
    await user.keyboard(TO_ROW)
    expect(item('Export as')).toHaveFocus()

    await user.keyboard(key)
    expect(item('PDF')).toHaveFocus()
  })

  it('runs the up and down arrows through every row on screen', async () => {
    const user = await openFileMenu()
    await user.keyboard(TO_ROW + '{ArrowRight}{ArrowDown}{ArrowDown}')
    expect(item('Delete')).toHaveFocus()

    await user.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}')
    expect(item('Export as')).toHaveFocus()
    expect(menu('Export as')).toBeInTheDocument()

    await user.keyboard('{ArrowRight}')
    expect(item('PDF')).toHaveFocus()
  })

  it('closes one level at a time with the back arrow, and everything with Escape', async () => {
    const user = await openFileMenu()
    await user.keyboard(TO_ROW + '{ArrowRight}{ArrowDown}{ArrowRight}')
    expect(item('PNG')).toHaveFocus()

    await user.keyboard('{ArrowLeft}')
    expect(queryMenu('Image')).toBeNull()
    expect(item('Image')).toHaveFocus()

    await user.keyboard('{ArrowLeft}')
    expect(queryMenu('Export as')).toBeNull()
    expect(item('Export as')).toHaveFocus()

    await user.keyboard('{ArrowRight}{Escape}')
    expect(screen.queryByRole('menu')).toBeNull()
    expect(screen.getByRole('button', { name: 'File' })).toHaveFocus()
  })

  it('can start open, and closes from its own row, which keeps the focus', async () => {
    const onOpenChange = vi.fn()
    const user = await openFileMenu({ sub: { defaultOpen: true, onOpenChange } })
    await user.keyboard(TO_ROW)
    expect(menu('Export as')).toBeInTheDocument()
    expect(onOpenChange).not.toHaveBeenCalled()

    await user.keyboard('{ArrowLeft}')

    expect(queryMenu('Export as')).toBeNull()
    expect(item('Export as')).toHaveFocus()
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
  })

  it('mirrors the arrows in a right-to-left language', async () => {
    direction.current = 'rtl'
    const user = await openFileMenu()
    await user.keyboard(TO_ROW + '{ArrowRight}')
    expect(queryMenu('Export as')).toBeNull()

    await user.keyboard('{ArrowLeft}')
    expect(item('PDF')).toHaveFocus()

    await user.keyboard('{ArrowRight}')
    expect(queryMenu('Export as')).toBeNull()
  })

  it('stays shut when its row is off', async () => {
    const user = await openFileMenu({ row: { disabled: true } })
    fireEvent.click(item('Export as'))
    await user.keyboard('{ArrowDown}{ArrowDown}')

    expect(queryMenu('Export as')).toBeNull()
    expect(item('Delete')).toHaveFocus()
  })

  it('tells the caller when it opens and closes', async () => {
    const onOpenChange = vi.fn()
    const user = await openFileMenu({ sub: { onOpenChange } })
    await user.click(item('Export as'))
    await user.click(item('Export as'))
    await user.click(item('Export as'))
    await user.click(item('PDF'))

    expect(onOpenChange.mock.calls).toEqual([[true], [false], [true], [false]])
  })

  it('leaves a controlled submenu to the caller', async () => {
    const onOpenChange = vi.fn()
    const user = await openFileMenu({ sub: { open: true, onOpenChange } })
    await user.click(item('Export as'))

    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
    expect(menu('Export as')).toBeInTheDocument()
  })

  it("runs the caller's handlers first, which can keep it shut", async () => {
    const user = await openFileMenu({
      row: { onClick: (e) => e.preventDefault(), onKeyDown: (e) => e.preventDefault() },
    })
    await user.click(item('Export as'))
    await user.keyboard('{ArrowRight}')

    expect(queryMenu('Export as')).toBeNull()
  })

  it('passes on the props an element takes, not the ones that place a floating panel', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const user = await openFileMenu({
      row: { id: 'export-row' },
      choices: {
        className: 'text-xs',
        'aria-label': 'Formats',
        sideOffset: 8,
        alignOffset: -4,
        collisionPadding: 16,
        avoidCollisions: true,
        loop: true,
        forceMount: true,
        onEscapeKeyDown: () => {},
      },
    })
    expect(queryMenu('Export as')).toBeNull()
    await user.click(item('Export as'))

    expect(item('Export as')).toHaveAttribute('id', 'export-row')
    expect(menu('Formats')).toHaveClass('text-xs')
    expect(error).not.toHaveBeenCalled()
    error.mockRestore()
  })

  describe('in a menu that scrolls', () => {
    const rect = (top: number, bottom: number) => ({ top, bottom }) as DOMRect

    /** The menu shows 0 to 200; the row that opens the choices sits at `row`, the last choice ends at `end`. */
    function layOut({ row, end }: { row: number; end: number }) {
      return vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
        if (this.getAttribute('role') === 'menuitem') return rect(row, row + 44)
        return this.hasAttribute('data-radix-menu-content') ? rect(0, 200) : rect(row + 44, end)
      })
    }

    it.each([
      ['brings the last choice up from below the fold', { row: 100, end: 240 }, 45],
      ['stops at the row that opened them when they are taller than the menu', { row: 100, end: 900 }, 95],
      ['stays where it is when they already show', { row: 20, end: 150 }, 0],
    ])('%s', async (_, layout, scrollTop) => {
      const user = await openFileMenu()
      const measured = layOut(layout)
      await user.click(item('Export as'))
      measured.mockRestore()

      expect(menu('File').scrollTop).toBe(scrollTop)
    })
  })
})

describe('a DropdownMenu submenu from 768px up', () => {
  it('opens beside its menu, as a panel of its own', async () => {
    useDesktop()
    const user = await openFileMenu()
    await user.click(item('Export as'))

    expect(item('Export as')).toHaveAttribute('aria-expanded', 'true')
    expect(menu('File')).not.toContainElement(menu('Export as'))
    expect(menu('Export as')).toHaveAttribute('data-side', 'right')
  })

  it('keeps its keys', async () => {
    useDesktop()
    const user = await openFileMenu()
    await user.keyboard(TO_ROW + '{ArrowRight}')
    expect(item('PDF')).toHaveFocus()

    await user.keyboard('{ArrowLeft}')
    expect(queryMenu('Export as')).toBeNull()
    expect(item('Export as')).toHaveFocus()
  })
})
