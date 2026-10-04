import { StrictMode } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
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

describe('RichTextEditor — markdown round-trip', () => {
  // Blank lines an author typed with Enter survive save → reload. They used to be parsed via
  // markdown → HTML (`marked`), which has no representation for an empty paragraph, so every
  // blank line collapsed the moment the value came back from the store.
  it('keeps the empty paragraphs a blank line stands for', async () => {
    render(<RichTextEditor value={'first\n\n\n\n&nbsp;\n\nsecond'} aria-label="Description" />)

    await waitFor(() => expect(document.querySelector('.ProseMirror')).toBeTruthy())
    const paragraphs = document.querySelectorAll('.ProseMirror > p')
    expect(paragraphs).toHaveLength(4)
    expect(paragraphs[0]).toHaveTextContent('first')
    expect(paragraphs[1]).toHaveTextContent('')
    expect(paragraphs[2]).toHaveTextContent('')
    expect(paragraphs[3]).toHaveTextContent('second')
  })

  it('emits those blank lines back out of onChange, so a save→load cycle is stable', async () => {
    const onChange = vi.fn()
    const value = 'first\n\n\n\nsecond'
    render(<RichTextEditor value={value} onChange={onChange} aria-label="Description" />)

    await waitFor(() => expect(document.querySelector('.ProseMirror')).toBeTruthy())
    const editor = screen.getByRole('textbox', { name: 'Description' })
    // Any edit re-serializes the whole document; the blank line must still be in what is saved.
    fireEvent.input(editor)
    await waitFor(() => expect(onChange).toHaveBeenCalled())
    expect(onChange.mock.lastCall?.[0]).toBe(value)
  })

  // Tables are inserted headerless, which markdown can only write as a blank header line. Reading
  // that line back as a real header row would grow an empty grey row on every reload.
  it('reads a table whose markdown header line is blank back as a headerless table', async () => {
    render(<RichTextEditor value={'|   |   |\n| --- | --- |\n| a | b |\n| c | d |'} aria-label="Description" />)

    await waitFor(() => expect(document.querySelector('.ProseMirror table')).toBeTruthy())
    expect(document.querySelectorAll('.ProseMirror th')).toHaveLength(0)
    expect(document.querySelectorAll('.ProseMirror tr')).toHaveLength(2)
    expect(document.querySelector('.ProseMirror tr')).toHaveTextContent('ab')
  })

  it('keeps a table header that has text', async () => {
    render(<RichTextEditor value={'| Name | Age |\n| --- | --- |\n| a | b |'} aria-label="Description" />)

    await waitFor(() => expect(document.querySelector('.ProseMirror table')).toBeTruthy())
    const headers = document.querySelectorAll('.ProseMirror th')
    expect(headers).toHaveLength(2)
    expect(headers[0]).toHaveTextContent('Name')
  })
})

describe('RichTextEditor — StrictMode', () => {
  afterEach(() => vi.useRealTimers())

  // tiptap's `useEditor` builds the editor during render and destroys it on a 1ms timer unless
  // its mount effect has cancelled that first. In the browser, effects of a tree that resolved
  // under Suspense run in a later task than its render, so the timer wins: the effects first see
  // an editor that is already destroyed, and the live one only arrives on the next render.
  // `act` flushes effects in the same task and hides that gap — this sibling stands in for the
  // time that passes between the editor's render and its effects.
  function TimePasses() {
    vi.advanceTimersByTime(5)
    return null
  }

  it('mounts a readOnly editor without calling into a destroyed instance', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const value = '**Agreed:** launch on _1 March_.\n\n1. Final QA\n2. Announce'

    render(
      <StrictMode>
        <RichTextEditor readOnly value={value} />
        <TimePasses />
      </StrictMode>
    )

    const content = document.querySelector('.ProseMirror')
    expect(content).toHaveTextContent('Final QA')
    expect(content).toHaveAttribute('contenteditable', 'false')
  })
})
