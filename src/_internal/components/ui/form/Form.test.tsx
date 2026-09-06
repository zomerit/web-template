import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Form } from './Form'
import type { Field } from './types'

type Draft = { name: string; email: string }

const FIELDS: Field<Draft>[] = [
  { key: 'name', label: 'Name', required: true, placeholder: 'Jane Doe' },
  { key: 'email', label: 'Email', placeholder: 'jane@example.com' },
]

describe('Form — schema-driven render + submit (RFC 0069 §5.3)', () => {
  it('renders one input per field, seeded from `value`', () => {
    render(<Form fields={FIELDS} value={{ name: 'Ada', email: '' }} />)

    expect(screen.getByPlaceholderText('Jane Doe')).toHaveValue('Ada')
    expect(screen.getByPlaceholderText('jane@example.com')).toHaveValue('')
  })

  it('submits the edited draft', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(<Form fields={FIELDS} value={{ name: '', email: '' }} onSubmit={onSubmit} />)

    await user.type(screen.getByPlaceholderText('Jane Doe'), 'Grace')
    await user.type(screen.getByPlaceholderText('jane@example.com'), 'grace@example.com')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(onSubmit).toHaveBeenCalledWith({ name: 'Grace', email: 'grace@example.com' })
  })

  it('blocks submit and shows an error when a required field is empty', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(<Form fields={FIELDS} value={{ name: '', email: '' }} onSubmit={onSubmit} />)

    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByText('Name is required')).toBeInTheDocument()
  })

  it('runs cross-field `validate` and surfaces its message instead of submitting', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(
      <Form
        fields={FIELDS}
        value={{ name: 'Ada', email: '' }}
        onSubmit={onSubmit}
        validate={(draft) => (draft.email ? '' : 'Email is required for this form')}
      />
    )

    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByText('Email is required for this form')).toBeInTheDocument()
  })

  it('re-seeds the draft when a new `value` reference is passed (e.g. after a reload)', () => {
    const { rerender } = render(<Form fields={FIELDS} value={{ name: 'Ada', email: '' }} />)
    expect(screen.getByPlaceholderText('Jane Doe')).toHaveValue('Ada')

    rerender(<Form fields={FIELDS} value={{ name: 'Grace', email: '' }} />)
    expect(screen.getByPlaceholderText('Jane Doe')).toHaveValue('Grace')
  })

  it('renders read-only values with no editors when `readOnly`', () => {
    render(<Form fields={FIELDS} value={{ name: 'Ada', email: '' }} readOnly />)

    expect(screen.getByText('Ada')).toBeInTheDocument()
    expect(screen.queryByPlaceholderText('Jane Doe')).not.toBeInTheDocument()
  })

  it('groups consecutive fields sharing a `section` under one heading', () => {
    const sectioned: Field<Draft>[] = [
      { ...FIELDS[0], section: 'Identity' },
      { ...FIELDS[1], section: 'Contact' },
    ]
    render(<Form fields={sectioned} value={{ name: 'Ada', email: 'ada@example.com' }} />)

    const identity = screen.getByRole('group', { name: 'Identity' })
    const contact = screen.getByRole('group', { name: 'Contact' })

    expect(identity).toContainElement(screen.getByPlaceholderText('Jane Doe'))
    expect(contact).toContainElement(screen.getByPlaceholderText('jane@example.com'))
  })

  it('renders no section chrome when the schema declares none', () => {
    render(<Form fields={FIELDS} value={{ name: 'Ada', email: '' }} />)

    expect(screen.queryAllByRole('group')).toHaveLength(0)
  })
})
