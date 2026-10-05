import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Main } from './Main'

/**
 * `fill` opts a page out of the scroll area, not out of the compact nav bar. Without the inset
 * a full-height child — a calendar grid, a board, a canvas — runs to the bottom edge and its
 * last row sits under the floating bar, with no supported way for the page to learn how much
 * room the bar takes. Pages worked around it by hand: `padding-bottom: 2rem` on the grid, or a
 * `min-height` on every cell, which in an `auto-rows-fr` grid grows all the rows instead of
 * clearing the bar.
 */
describe('Main fill', () => {
  it('reserves the compact nav bar inset and the action bar', () => {
    render(<Main fill>content</Main>)
    const main = screen.getByRole('main')
    expect(main.className).toContain(
      '[padding-bottom:calc(var(--content-bottom-inset)+var(--bottom-action-bar-height))]'
    )
  })

  it('is still the main landmark', () => {
    render(<Main fill>content</Main>)
    // `fill` is a layout choice; the page does not stop being the document's main region
    // because it manages its own scrolling.
    expect(screen.getByRole('main')).toHaveAttribute('data-part', 'fill')
  })

  it('leaves the scrolling branch as the landmark too', () => {
    render(<Main>content</Main>)
    const main = screen.getByRole('main')
    expect(main).not.toHaveAttribute('data-part', 'fill')
    expect(main.className).toContain('--content-bottom-inset')
  })
})

describe('Main padded', () => {
  it('reserves only the bars on screen, so content scrolls under the nav bar to the edge', () => {
    // A fixed extra (the old +4.75rem, guessed for a compact action bar every page might have)
    // left a dead band at the end of every scroll on the pages that had none. The action bar
    // now reports its own height while it is on screen, and 0 otherwise.
    render(<Main>content</Main>)
    expect(screen.getByRole('main').className).toContain(
      '[padding-bottom:calc(1rem+var(--content-bottom-inset)+var(--bottom-action-bar-height))]'
    )
  })

  it('keeps the safe area at regular width', () => {
    // No compact nav bar exists at md+, so the page ends on a 3rem run-out rather than at the
    // window edge — and an installed iPad app still has a home indicator to clear on top of it.
    render(<Main>content</Main>)
    expect(screen.getByRole('main').className).toContain('md:[padding-bottom:calc(3rem+var(--safe-bottom))]')
  })
})
