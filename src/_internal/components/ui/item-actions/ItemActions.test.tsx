import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { ItemActions, ItemActionsTrigger } from './ItemActions'
import type { ItemAction } from './ItemActions'

// jsdom has no PointerEvent, so `fireEvent.pointerDown` would drop `pointerType`.
beforeAll(() => {
  if (typeof window.PointerEvent === 'undefined') {
    class PointerEventPolyfill extends MouseEvent {
      pointerType: string
      isPrimary: boolean
      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init)
        this.pointerType = init.pointerType ?? 'mouse'
        this.isPrimary = init.isPrimary ?? true
      }
    }
    window.PointerEvent = PointerEventPolyfill as unknown as typeof PointerEvent
  }
})

const originalMatchMedia = window.matchMedia

/** A desktop (regular width, mouse with hover) when `wide`, else a phone (compact width, finger). */
function stubWidth(wide: boolean) {
  stubDevice({ wide, touch: !wide })
}

function stubDevice({ wide, touch }: { wide: boolean; touch: boolean }) {
  const matching = [wide && '(min-width: 768px)', !touch && '(pointer: fine)', !touch && '(hover: hover)']
  window.matchMedia = ((media: string) => ({
    matches: matching.includes(media),
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia
}

afterEach(() => {
  window.matchMedia = originalMatchMedia
  vi.useRealTimers()
})

function setup({ swipe = false } = {}) {
  const onRow = vi.fn()
  const rename = vi.fn()
  const remove = vi.fn()
  const actions: ItemAction[] = [
    { id: 'rename', label: 'Rename', onSelect: rename },
    { id: 'done', label: 'Done', onSelect: vi.fn(), hidden: true },
    {
      id: 'delete',
      label: 'Delete',
      onSelect: remove,
      destructive: true,
      swipe,
    },
  ]
  render(
    <ItemActions label="Topic actions" title="Groceries" actions={actions}>
      <div role="button" tabIndex={0} onClick={onRow}>
        Groceries
        <ItemActionsTrigger />
      </div>
    </ItemActions>
  )
  return { onRow, rename, remove, row: screen.getByText('Groceries', { selector: '[role=button]' }) }
}

describe('ItemActions at regular width', () => {
  it('opens a dropdown menu from the trigger without selecting the row', async () => {
    stubWidth(true)
    const { onRow, rename } = setup()
    await userEvent.click(screen.getByRole('button', { name: 'Topic actions' }))

    expect(screen.getByRole('menu')).toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: 'Done' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('menuitem', { name: 'Rename' }))
    expect(rename).toHaveBeenCalledOnce()
    expect(onRow).not.toHaveBeenCalled()
  })
})

describe('ItemActions at compact width', () => {
  it('opens a titled action sheet from the trigger and runs the tapped action', async () => {
    stubWidth(false)
    const { onRow, remove } = setup()
    await userEvent.click(screen.getByRole('button', { name: 'Topic actions' }))

    const sheet = screen.getByRole('dialog', { name: 'Groceries' })
    expect(sheet).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Done' })).not.toBeInTheDocument()
    // A plain click: vaul's drag handler reads a CSS transform jsdom doesn't compute on pointerup.
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(remove).toHaveBeenCalledOnce()
    expect(onRow).not.toHaveBeenCalled()
  })

  it('opens on a touch-and-hold and swallows the click that follows', () => {
    stubWidth(false)
    vi.useFakeTimers()
    const { onRow, row } = setup()

    fireEvent.pointerDown(row, { pointerType: 'touch', clientX: 10, clientY: 10 })
    act(() => vi.advanceTimersByTime(500))
    fireEvent.pointerUp(row, { pointerType: 'touch' })
    fireEvent.click(row)

    expect(screen.getByRole('dialog', { name: 'Groceries' })).toBeInTheDocument()
    expect(onRow).not.toHaveBeenCalled()
  })

  it('treats a short tap as a tap', () => {
    stubWidth(false)
    vi.useFakeTimers()
    const { onRow, row } = setup()

    fireEvent.pointerDown(row, { pointerType: 'touch', clientX: 10, clientY: 10 })
    act(() => vi.advanceTimersByTime(200))
    fireEvent.pointerUp(row, { pointerType: 'touch' })
    fireEvent.click(row)
    act(() => vi.advanceTimersByTime(500))

    expect(onRow).toHaveBeenCalledOnce()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('abandons the hold when the finger drifts into a scroll, or for a mouse', () => {
    stubWidth(false)
    vi.useFakeTimers()
    const { row } = setup()

    fireEvent.pointerDown(row, { pointerType: 'touch', clientX: 10, clientY: 10 })
    fireEvent.pointerMove(row, { pointerType: 'touch', clientX: 10, clientY: 40 })
    act(() => vi.advanceTimersByTime(600))
    fireEvent.pointerDown(row, { pointerType: 'mouse', clientX: 10, clientY: 10 })
    act(() => vi.advanceTimersByTime(600))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('marks the row held while the finger rests on it and while its sheet is open', () => {
    stubWidth(false)
    vi.useFakeTimers()
    const { row } = setup()
    const wrapper = row.parentElement!

    fireEvent.pointerDown(row, { pointerType: 'touch', clientX: 10, clientY: 10 })
    expect(wrapper).toHaveAttribute('data-held')
    fireEvent.pointerMove(row, { pointerType: 'touch', clientX: 10, clientY: 40 })
    expect(wrapper).not.toHaveAttribute('data-held')

    fireEvent.pointerDown(row, { pointerType: 'touch', clientX: 10, clientY: 10 })
    act(() => vi.advanceTimersByTime(500))
    fireEvent.pointerUp(row, { pointerType: 'touch' })
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(wrapper).toHaveAttribute('data-held')
  })
})

describe('ItemActions on a touch screen at regular width (a tablet)', () => {
  it('opens the sheet, not a menu anchored to the ⋯', async () => {
    stubDevice({ wide: true, touch: true })
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'Topic actions' }))
    expect(screen.getByRole('dialog', { name: 'Groceries' })).toBeInTheDocument()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })
})

describe('ItemActions swipe', () => {
  const swipePanel = () => document.querySelector<HTMLElement>('[data-part="swipe-actions"]')!

  function swipe(row: HTMLElement, from: [number, number], to: [number, number]) {
    fireEvent.pointerDown(row, { pointerType: 'touch', clientX: from[0], clientY: from[1] })
    fireEvent.pointerMove(row, { pointerType: 'touch', clientX: (from[0] + to[0]) / 2, clientY: (from[1] + to[1]) / 2 })
    fireEvent.pointerMove(row, { pointerType: 'touch', clientX: to[0], clientY: to[1] })
    fireEvent.pointerUp(row, { pointerType: 'touch', clientX: to[0], clientY: to[1] })
    fireEvent.click(row)
  }

  it('reveals the actions on a left swipe, without opening the row', () => {
    stubWidth(false)
    const { onRow, remove, row } = setup({ swipe: true })

    swipe(row, [200, 20], [140, 22])
    // One 72px button plus the 8px gap between it and the row.
    expect(swipePanel().style.width).toBe('80px')
    expect(onRow).not.toHaveBeenCalled()

    fireEvent.click(within(swipePanel()).getByRole('button', { name: 'Delete' }))
    expect(remove).toHaveBeenCalledOnce()
    expect(swipePanel().style.width).toBe('0px')
  })

  it('snaps back when the swipe is short, and ignores a vertical drag', () => {
    stubWidth(false)
    const { row } = setup({ swipe: true })

    swipe(row, [200, 20], [180, 20])
    expect(swipePanel().style.width).toBe('0px')
    swipe(row, [200, 20], [150, 120])
    expect(swipePanel().style.width).toBe('0px')
  })

  it('ignores a right swipe on a closed row', () => {
    stubWidth(false)
    const { onRow, row } = setup({ swipe: true })

    swipe(row, [100, 20], [200, 20])
    expect(swipePanel().style.width).toBe('0px')
    // Not claimed as a swipe, so the tap-shaped click that follows still opens the row.
    expect(onRow).toHaveBeenCalledOnce()
  })

  it('closes on a tap on the open row instead of opening it', () => {
    stubWidth(false)
    const { onRow, row } = setup({ swipe: true })

    swipe(row, [200, 20], [120, 20])
    fireEvent.pointerDown(row, { pointerType: 'touch', clientX: 50, clientY: 20 })
    fireEvent.pointerUp(row, { pointerType: 'touch', clientX: 50, clientY: 20 })
    fireEvent.click(row)

    expect(swipePanel().style.width).toBe('0px')
    expect(onRow).not.toHaveBeenCalled()
  })

  it('is not offered under a mouse', () => {
    stubWidth(true)
    setup({ swipe: true })
    expect(document.querySelector('[data-part="swipe-actions"]')).toBeNull()
  })
})
