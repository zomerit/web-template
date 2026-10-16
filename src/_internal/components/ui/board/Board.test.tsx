import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Board } from './Board'

type Deal = { id: string; name: string; stage: string }
const DEALS: Deal[] = [
  { id: 'd1', name: 'Acme renewal', stage: 'lead' },
  { id: 'd2', name: 'Globex pilot', stage: 'lead' },
  { id: 'd3', name: 'Initech', stage: 'won' },
]
const COLUMNS = [
  { id: 'lead', title: 'Lead', limit: 1 },
  { id: 'won', title: 'Won' },
]

function renderBoard(onMove = vi.fn()) {
  render(
    <Board
      label="Deals by stage"
      columns={COLUMNS}
      items={DEALS}
      getId={(d) => d.id}
      columnOf={(d) => d.stage}
      getItemName={(d) => d.name}
      renderCard={(d) => <span>{d.name}</span>}
      onMove={onMove}
    />
  )
  return onMove
}

/** jsdom lays nothing out; give every element a width so the board can decide its form. */
function stubWidth(width: number) {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    width,
    height: 40,
    top: 0,
    left: 0,
    right: width,
    bottom: 40,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  } as DOMRect)
}

afterEach(() => vi.restoreAllMocks())

describe('Board', () => {
  it('shows each column with its cards, its count, and a badge when over its limit', () => {
    stubWidth(1200)
    renderBoard()
    const lead = screen.getByRole('region', { name: 'Lead' })
    expect(within(lead).getByText('Acme renewal')).toBeTruthy()
    expect(within(lead).getByLabelText('2 of 1, over the limit')).toBeTruthy()
    expect(within(screen.getByRole('region', { name: 'Won' })).getByText('Initech')).toBeTruthy()
  })

  it('makes every card a draggable, focusable control', () => {
    stubWidth(1200)
    renderBoard()
    const cards = screen.getAllByRole('button').filter((el) => el.getAttribute('aria-roledescription') === 'sortable')
    expect(cards).toHaveLength(3)
    expect(cards.every((card) => card.tabIndex === 0)).toBe(true)
  })

  it('on a narrow screen shows one column and moves a card with Move to…', async () => {
    stubWidth(500)
    const onMove = renderBoard()
    const list = screen.getByRole('list', { name: 'Lead' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(2)
    expect(screen.queryByText('Initech')).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Move Acme renewal' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Won' }))
    expect(onMove).toHaveBeenCalledWith({ itemId: 'd1', toColumn: 'won', toIndex: 1 })
  })
})
