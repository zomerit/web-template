import { act, fireEvent, render, screen } from '@testing-library/react'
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

/** Regular width (≥768px) when `wide`, compact otherwise; every other query is false. */
function stubWidth(wide: boolean) {
  window.matchMedia = ((media: string) => ({
    matches: wide && media === '(min-width: 768px)',
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia
}

afterEach(() => {
  window.matchMedia = originalMatchMedia
  vi.useRealTimers()
})

function setup() {
  const onRow = vi.fn()
  const rename = vi.fn()
  const remove = vi.fn()
  const actions: ItemAction[] = [
    { id: 'rename', label: 'Rename', onSelect: rename },
    { id: 'done', label: 'Done', onSelect: vi.fn(), hidden: true },
    { id: 'delete', label: 'Delete', onSelect: remove, destructive: true },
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
})
