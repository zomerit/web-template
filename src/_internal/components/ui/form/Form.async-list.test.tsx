import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Form } from './Form'
import { ObjectViewer } from './ObjectViewer'
import type { Field } from './types'

const save = () => screen.getByRole('button', { name: 'Save changes' })
/** A row's field, in either layout (rows from md, cards below). */
const cell = (row: number, label: string) =>
  within(screen.getByRole('group', { name: `Row ${row}` })).getByLabelText(new RegExp(`^${label}`))

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}

describe('Form — validateAsync (RFC 0151 §4.4)', () => {
  type D = { number: string }

  it('checks on blur after the sync checks pass, and shows it is checking', async () => {
    const user = userEvent.setup()
    const answer = deferred<string | null>()
    const validateAsync = vi.fn(() => answer.promise)
    const fields: Field<D>[] = [{ key: 'number', label: 'Number', required: true, validateAsync }]
    render(<Form fields={fields} value={{ number: '' }} />)

    // Empty: the required check answers, the server is not asked.
    await user.click(screen.getByLabelText(/Number/))
    await user.tab()
    expect(validateAsync).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText(/Number/), 'INV-1')
    await user.tab()
    expect(validateAsync).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Checking…')).toBeInTheDocument()

    await act(async () => answer.resolve('This number is already used'))
    expect(screen.getByText('This number is already used')).toBeInTheDocument()
    expect(screen.queryByText('Checking…')).toBeNull()
  })

  it('drops a late answer for a value the field no longer holds', async () => {
    const user = userEvent.setup()
    const first = deferred<string | null>()
    const validateAsync = vi.fn().mockReturnValueOnce(first.promise).mockResolvedValue(null)
    const fields: Field<D>[] = [{ key: 'number', label: 'Number', validateAsync }]
    render(<Form fields={fields} value={{ number: '' }} />)

    await user.type(screen.getByLabelText('Number'), 'INV-1')
    await user.tab()
    await user.type(screen.getByLabelText('Number'), '2')
    await act(async () => first.resolve('Already used'))
    expect(screen.queryByText('Already used')).toBeNull()
  })

  it('blocks submit on the answer, and does not ask twice for the same value', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    const validateAsync = vi.fn(async (value: string) => (value === 'INV-1' ? 'Already used' : null))
    const fields: Field<D>[] = [{ key: 'number', label: 'Number', validateAsync }]
    render(<Form fields={fields} value={{ number: '' }} onSubmit={onSubmit} />)

    await user.type(screen.getByLabelText('Number'), 'INV-1')
    await user.tab()
    await user.click(save())
    expect(onSubmit).not.toHaveBeenCalled()
    expect(validateAsync).toHaveBeenCalledTimes(1)

    await user.clear(screen.getByLabelText('Number'))
    await user.type(screen.getByLabelText('Number'), 'INV-2')
    await user.click(save())
    expect(onSubmit).toHaveBeenCalledWith({ number: 'INV-2' })
  })

  it('a check that fails to run never blocks the form', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    const fields: Field<D>[] = [
      { key: 'number', label: 'Number', validateAsync: () => Promise.reject(new Error('offline')) },
    ]
    render(<Form fields={fields} value={{ number: 'X' }} onSubmit={onSubmit} />)
    await user.click(save())
    expect(onSubmit).toHaveBeenCalled()
  })
})

describe('Form — list', () => {
  type Line = { description: string; qty: number | null }
  type Invoice = { lines: Line[] }
  const fields: Field<Invoice>[] = [
    {
      key: 'lines',
      label: 'Lines',
      type: 'list',
      min: 1,
      max: 3,
      addLabel: 'Add line',
      fields: [
        { key: 'description', label: 'Description', required: true },
        { key: 'qty', label: 'Qty', type: 'number' },
      ] satisfies Field<Line>[],
    },
  ]

  it('adds rows up to max, and edits each row', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(<Form fields={fields} value={{ lines: [{ description: 'Design', qty: 1 }] }} onSubmit={onSubmit} />)
    await user.click(screen.getByRole('button', { name: 'Add line' }))
    await user.type(cell(2, 'Description'), 'Build')
    await user.click(screen.getByRole('button', { name: 'Add line' }))
    expect(screen.queryByRole('button', { name: 'Add line' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Remove row 3' }))
    await user.click(save())
    expect(onSubmit).toHaveBeenCalledWith({
      lines: [
        { description: 'Design', qty: 1 },
        { description: 'Build', qty: null },
      ],
    })
  })

  it('validates each row and names the first failing one', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(<Form fields={fields} value={{ lines: [{ description: '', qty: 2 }] }} onSubmit={onSubmit} />)
    await user.click(save())
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByText('Row 1: Description is required')).toBeInTheDocument()
    expect(cell(1, 'Description')).toHaveAttribute('aria-invalid', 'true')
  })

  it('keeps min rows: the last one cannot be removed, and an empty list says so', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<Form fields={fields} value={{ lines: [{ description: 'A', qty: 1 }] }} />)
    expect(screen.queryByRole('button', { name: 'Remove row 1' })).toBeNull()
    unmount()
    render(<Form fields={fields} value={{ lines: [] }} onSubmit={vi.fn()} />)
    await user.click(save())
    expect(screen.getByText('Add at least 1')).toBeInTheDocument()
  })

  it('moves a row with the Move menu', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(
      <Form
        fields={fields}
        value={{
          lines: [
            { description: 'First', qty: 1 },
            { description: 'Second', qty: 2 },
          ],
        }}
        onSubmit={onSubmit}
      />
    )
    await user.click(screen.getByRole('button', { name: 'Move row 2' }))
    await user.click(screen.getByRole('menuitem', { name: 'Move to top' }))
    await user.click(save())
    expect(onSubmit.mock.calls[0][0].lines.map((l: Line) => l.description)).toEqual(['Second', 'First'])
  })

  it('reads each row in ObjectViewer', () => {
    render(<ObjectViewer fields={fields} value={{ lines: [{ description: 'Design', qty: 3 }] }} />)
    const list = screen.getByRole('list')
    expect(within(list).getByText('Design')).toBeInTheDocument()
    expect(within(list).getByText('3')).toBeInTheDocument()
  })
})
