import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Form } from './Form'
import { ObjectViewer } from './ObjectViewer'
import type { Field, FileFieldValue } from './types'

// RFC 0151 §4.4 — one test per new field type: it draws its primitive, edits, and reads back.

const save = () => screen.getByRole('button', { name: 'Save changes' })

describe('Form — boolean', () => {
  type D = { active: boolean; terms: boolean }
  const fields: Field<D>[] = [
    { key: 'active', label: 'Active', type: 'boolean' },
    { key: 'terms', label: 'Terms', type: 'boolean', required: true },
  ]

  it('is a switch, and a required one must be on', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(<Form fields={fields} value={{ active: false, terms: false }} onSubmit={onSubmit} />)
    await user.click(screen.getByRole('switch', { name: 'Active' }))
    await user.click(save())
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByText('Terms is required')).toBeInTheDocument()
    await user.click(screen.getByRole('switch', { name: /Terms/ }))
    await user.click(save())
    expect(onSubmit).toHaveBeenCalledWith({ active: true, terms: true })
  })

  it('reads Yes / No', () => {
    render(<ObjectViewer fields={fields} value={{ active: true, terms: false }} />)
    expect(screen.getByText('Yes')).toBeInTheDocument()
    expect(screen.getByText('No')).toBeInTheDocument()
  })
})

describe('Form — radio', () => {
  type D = { size: string }
  const fields: Field<D>[] = [
    {
      key: 'size',
      label: 'Size',
      type: 'radio',
      options: [
        { value: 's', label: 'Small' },
        { value: 'l', label: 'Large' },
      ],
    },
  ]

  it('picks one option', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(<Form fields={fields} value={{ size: 's' }} onSubmit={onSubmit} />)
    await user.click(screen.getByRole('radio', { name: 'Large' }))
    await user.click(save())
    expect(onSubmit).toHaveBeenCalledWith({ size: 'l' })
  })

  it('reads the option label', () => {
    render(<ObjectViewer fields={fields} value={{ size: 'l' }} />)
    expect(screen.getByText('Large')).toBeInTheDocument()
  })
})

describe('Form — time', () => {
  type D = { opens: string }
  const fields: Field<D>[] = [{ key: 'opens', label: 'Opens', type: 'time' }]

  it('shows the time, or a placeholder when empty', () => {
    const { unmount } = render(<Form fields={fields} value={{ opens: '08:30' }} />)
    expect(screen.getByRole('button', { name: 'Select time' }).textContent).toBe('08:30')
    unmount()
    render(<Form fields={fields} value={{ opens: '' }} />)
    expect(screen.getByRole('button', { name: 'Select time' }).textContent).toBe('Choose a time')
  })
})

describe('Form — email, tel, url, password', () => {
  type D = { email: string; phone: string; site: string; secret: string }
  const fields: Field<D>[] = [
    { key: 'email', label: 'Email', type: 'email' },
    { key: 'phone', label: 'Phone', type: 'tel' },
    { key: 'site', label: 'Website', type: 'url' },
    { key: 'secret', label: 'Password', type: 'password' },
  ]
  const empty = { email: '', phone: '', site: '', secret: '' }

  it('gives each the right input type and autofill', () => {
    render(<Form fields={fields} value={empty} />)
    expect(screen.getByLabelText('Email')).toHaveAttribute('type', 'email')
    expect(screen.getByLabelText('Email')).toHaveAttribute('autocomplete', 'email')
    expect(screen.getByLabelText('Phone')).toHaveAttribute('inputmode', 'tel')
    expect(screen.getByLabelText('Website')).toHaveAttribute('type', 'url')
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password')
  })

  it('checks the format on submit', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(<Form fields={fields} value={empty} onSubmit={onSubmit} />)
    await user.type(screen.getByLabelText('Email'), 'not-an-email')
    await user.type(screen.getByLabelText('Phone'), '12')
    await user.type(screen.getByLabelText('Website'), 'example.com')
    await user.click(save())
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByText(/Enter an email address/)).toBeInTheDocument()
    expect(screen.getByText(/Enter a phone number/)).toBeInTheDocument()
    expect(screen.getByText(/Enter a web address/)).toBeInTheDocument()
  })

  it('reads links, and never shows a password', () => {
    render(
      <ObjectViewer
        fields={fields}
        value={{ email: 'a@example.com', phone: '+31 20 123 4567', site: 'https://example.com', secret: 'hunter2' }}
      />
    )
    expect(screen.getByRole('link', { name: 'a@example.com' })).toHaveAttribute('href', 'mailto:a@example.com')
    expect(screen.getByRole('link', { name: '+31 20 123 4567' })).toHaveAttribute('href', 'tel:+31201234567')
    expect(screen.getByRole('link', { name: 'https://example.com' })).toHaveAttribute('target', '_blank')
    expect(screen.queryByText('hunter2')).toBeNull()
  })
})

describe('Form — currency', () => {
  type D = { price: number | null }
  const fields: Field<D>[] = [{ key: 'price', label: 'Price', type: 'currency', currency: 'USD' }]

  it('shows the symbol and submits a number', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(<Form fields={fields} value={{ price: null }} onSubmit={onSubmit} />)
    expect(screen.getByText('$')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Price'), '12.5')
    await user.click(save())
    expect(onSubmit).toHaveBeenCalledWith({ price: 12.5 })
  })

  it('reads as money', () => {
    render(<ObjectViewer fields={fields} value={{ price: 1234.5 }} />)
    expect(screen.getByText(/1,234\.50/)).toBeInTheDocument()
  })
})

describe('Form — file', () => {
  type D = { contract: FileFieldValue | null }

  it('uploads through the field’s calls and holds the finished file', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    const createUpload = vi.fn(async () => ({ fileId: 'f1', uploadUrl: 'https://storage.example/put' }))
    const completeUpload = vi.fn(async () => ({}))
    vi.stubGlobal(
      'XMLHttpRequest',
      class {
        upload = { onprogress: null }
        status = 200
        onload: (() => void) | null = null
        onerror: (() => void) | null = null
        open() {}
        setRequestHeader() {}
        send() {
          setTimeout(() => this.onload?.(), 0)
        }
      }
    )
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 200 }))
    )
    const fields: Field<D>[] = [
      { key: 'contract', label: 'Contract', type: 'file', upload: { createUpload, completeUpload } },
    ]
    const { container } = render(<Form fields={fields} value={{ contract: null }} onSubmit={onSubmit} />)

    expect(screen.getByRole('button', { name: 'Contract' }).textContent).toBe('Choose a file')
    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    await user.upload(input, new File(['%PDF'], 'contract.pdf', { type: 'application/pdf' }))

    await screen.findByText('contract.pdf')
    expect(createUpload).toHaveBeenCalledWith({
      filename: 'contract.pdf',
      contentType: 'application/pdf',
      sizeBytes: 4,
    })
    expect(completeUpload).toHaveBeenCalledWith('f1')
    await user.click(save())
    expect(onSubmit).toHaveBeenCalledWith({
      contract: { id: 'f1', name: 'contract.pdf', size: 4, contentType: 'application/pdf' },
    })
    vi.unstubAllGlobals()
  })
})
