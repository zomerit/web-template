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

type OrgDraft = { name: string; website: string; country: string; size: number | null }

const ORG_FIELDS: Field<OrgDraft>[] = [
  { key: 'name', label: 'Organization name', span: 2, required: true, section: 'Organization' },
  {
    key: 'website',
    label: 'Website',
    placeholder: 'https://example.com',
    comment: 'Your public site',
    section: 'Organization',
  },
  {
    key: 'country',
    label: 'Country',
    type: 'select',
    section: 'Organization',
    options: [
      { value: 'NL', label: 'Netherlands' },
      { value: 'ZW', label: 'Zimbabwe' },
    ],
  },
  { key: 'size', label: 'Head count', type: 'number', section: 'Billing' },
]

const ORG: OrgDraft = { name: 'Newcomer Ltd', website: '', country: 'ZW', size: 3 }

describe('Form — labels name their editors (WCAG 1.3.1, 3.3.1)', () => {
  it('names text and select editors by their label, unsectioned', () => {
    render(<Form fields={ORG_FIELDS.map(({ section: _, ...f }) => f)} value={ORG} />)

    expect(screen.getByRole('textbox', { name: 'Organization name' })).toHaveValue('Newcomer Ltd')
    expect(screen.getByRole('textbox', { name: 'Website' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Country' })).toHaveTextContent('Zimbabwe')
  })

  it('names every editor in the sectioned `card` layout with two columns', () => {
    render(<Form fields={ORG_FIELDS} value={ORG} columns={2} sectionVariant="card" />)

    const org = screen.getByRole('group', { name: 'Organization' })
    expect(org).toContainElement(screen.getByRole('textbox', { name: 'Organization name' }))
    expect(screen.getByRole('textbox', { name: 'Website' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Country' })).toHaveTextContent('Zimbabwe')
    expect(screen.getByRole('spinbutton', { name: 'Head count' })).toBeInTheDocument()
  })

  it('describes an editor by its comment, then by its error once one shows', async () => {
    const user = userEvent.setup()
    render(<Form fields={ORG_FIELDS} value={{ ...ORG, name: '' }} sectionVariant="card" />)

    expect(screen.getByRole('textbox', { name: 'Website' })).toHaveAccessibleDescription('Your public site')

    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(screen.getByRole('textbox', { name: 'Organization name' })).toHaveAccessibleDescription(
      'Organization name is required'
    )
  })
})
