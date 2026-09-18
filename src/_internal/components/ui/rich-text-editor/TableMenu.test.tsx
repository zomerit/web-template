import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { RichTextEditor } from './RichTextEditor'

const TABLE = '| a | b |\n| --- | --- |\n| c | d |'

/** Put the cursor in the first cell, so the table toolbar shows. */
async function focusFirstCell() {
  await waitFor(() => expect(document.querySelector('.ProseMirror td, .ProseMirror th')).toBeTruthy())
  const editor = screen.getByRole('textbox', { name: 'Notes' })
  const cell = document.querySelector('.ProseMirror th p, .ProseMirror td p')!
  editor.focus()
  const range = document.createRange()
  range.setStart(cell.firstChild ?? cell, 0)
  range.collapse(true)
  document.getSelection()!.removeAllRanges()
  document.getSelection()!.addRange(range)
  fireEvent.focus(editor)
  document.dispatchEvent(new Event('selectionchange'))
  return screen.findByRole('toolbar', { name: 'Table' }, { timeout: 2000 })
}

describe('RichTextEditor — table menu', () => {
  // jsdom has no layout: ProseMirror measures the selection to scroll it into view.
  beforeAll(() => {
    const rect = () => new DOMRect(0, 0, 0, 0)
    Range.prototype.getBoundingClientRect = rect
    Range.prototype.getClientRects = () => Object.assign([rect()], { item: () => rect() }) as unknown as DOMRectList
  })

  it('adds and deletes rows and columns from the toolbar', async () => {
    const onChange = vi.fn()
    render(<RichTextEditor value={TABLE} onChange={onChange} aria-label="Notes" />)
    await focusFirstCell()

    fireEvent.click(screen.getByRole('button', { name: 'Add row below' }))
    await waitFor(() => expect(document.querySelectorAll('.ProseMirror tr')).toHaveLength(3))

    fireEvent.click(screen.getByRole('button', { name: 'Add column right' }))
    await waitFor(() => expect(document.querySelectorAll('.ProseMirror tr:first-child > *')).toHaveLength(3))

    fireEvent.click(screen.getByRole('button', { name: 'Delete column' }))
    await waitFor(() => expect(document.querySelectorAll('.ProseMirror tr:first-child > *')).toHaveLength(2))

    fireEvent.click(screen.getByRole('button', { name: 'Delete table' }))
    await waitFor(() => expect(document.querySelector('.ProseMirror table')).toBeNull())
    expect(onChange).toHaveBeenCalled()
  })

  // The menu mounts inside the editor's parent — in a create dialog, inside its <form>.
  it('never submits a surrounding form', async () => {
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault())
    render(
      <form onSubmit={onSubmit}>
        <RichTextEditor value={TABLE} aria-label="Notes" />
      </form>
    )
    const toolbar = await focusFirstCell()

    for (const button of Array.from(toolbar.querySelectorAll('button')))
      expect(button).toHaveAttribute('type', 'button')
    fireEvent.click(screen.getByRole('button', { name: 'Delete row' }))
    await waitFor(() => expect(document.querySelectorAll('.ProseMirror tr')).toHaveLength(1))
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('offers no table toolbar in a read-only editor', async () => {
    render(<RichTextEditor value={TABLE} readOnly aria-label="Notes" />)
    await waitFor(() => expect(document.querySelector('.ProseMirror table')).toBeTruthy())
    expect(screen.queryByRole('toolbar', { name: 'Table' })).toBeNull()
  })
})
