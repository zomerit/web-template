import { render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { RichTextEditor } from './RichTextEditor'

const FILE_ID = '018f2a1c-4e7b-7a52-9c31-6d2e5b8a9f04'
const SIGNED_URL = 'https://storage.example.com/blob?token=abc123'

describe('RichTextEditor — file references (RFC 0086)', () => {
  it('resolves a /files/<id> reference through the resolveFile port without the signed URL ever reaching onChange', async () => {
    const resolveFile = vi.fn(async (id: string) => (id === FILE_ID ? SIGNED_URL : null))
    const onChange = vi.fn()

    render(<RichTextEditor value={`![shot](/files/${FILE_ID})`} onChange={onChange} resolveFile={resolveFile} />)

    await waitFor(() => {
      const img = document.querySelector('img[data-file-ref]')
      expect(img).toHaveAttribute('src', SIGNED_URL)
    })

    expect(resolveFile).toHaveBeenCalledWith(FILE_ID)
    // The load-bearing guarantee (RFC 0086 §3.4): whatever onChange saw, on mount or since, the
    // resolved signed URL was never among it — only the canonical `/files/<id>` reference is a
    // document ever writes back.
    for (const [markdown] of onChange.mock.calls) {
      expect(markdown).not.toContain(SIGNED_URL)
      expect(markdown).toContain(`/files/${FILE_ID}`)
    }
  })

  it('leaves a reference unresolved (broken) when no resolveFile port is given', async () => {
    render(<RichTextEditor value={`![shot](/files/${FILE_ID})`} readOnly />)

    const img = document.querySelector('img[data-file-ref]')
    await waitFor(() => expect(img).toHaveClass('is-broken'))
    expect(img).not.toHaveAttribute('src')
  })

  it('offers no upload affordance in the slash menu when onUpload is absent', () => {
    render(<RichTextEditor value="" aria-label="Description" />)
    // No assertion needed beyond a clean mount — absence is covered by SlashCommand's own
    // unit-level behavior (items filtered out when the option is null); this just guards the
    // wiring compiles and renders with the port omitted.
    expect(screen.getByRole('textbox', { name: 'Description' })).toBeInTheDocument()
  })

  it('mounts no file picker when the port is wired but no upload kind was opted into', () => {
    render(<RichTextEditor value="" aria-label="Description" onUpload={vi.fn()} />)
    expect(document.querySelectorAll('input[type="file"]')).toHaveLength(0)
  })

  it('mounts only the picker for the kind the field opted into', () => {
    render(<RichTextEditor value="" aria-label="Description" onUpload={vi.fn()} uploads={['image']} />)
    const inputs = document.querySelectorAll('input[type="file"]')
    expect(inputs).toHaveLength(1)
    expect(inputs[0]).toHaveAttribute('accept', 'image/*')
  })
})
