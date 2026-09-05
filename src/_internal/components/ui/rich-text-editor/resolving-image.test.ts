import { Editor } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { Markdown } from '@tiptap/markdown'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ResolvingImage } from './resolving-image'

const FILE_ID = '018f2a1c-4e7b-7a52-9c31-6d2e5b8a9f04'
const REF = `![shot](/files/${FILE_ID})`
const SIGNED_URL = 'https://storage.example.com/blob?token=abc123&X-Amz-Expires=900'

function mount(resolveFile: (id: string) => Promise<string | null>) {
  const element = document.createElement('div')
  document.body.appendChild(element)
  return new Editor({
    element,
    extensions: [StarterKit, ResolvingImage.configure({ resolveFile }), Markdown],
    content: `<p><img src="/files/${FILE_ID}" alt="shot" /></p>`,
  })
}

describe('ResolvingImage — RFC 0086 §3.4/§4.2 load-bearing invariant', () => {
  let editor: Editor | null = null

  afterEach(() => {
    editor?.destroy()
    editor = null
  })

  it('resolves the URL onto the rendered <img> but never onto the document, so a save after resolution still writes the canonical reference', async () => {
    const resolveFile = vi.fn(async (id: string) => (id === FILE_ID ? SIGNED_URL : null))
    editor = mount(resolveFile)

    // Resolution is async (a real fetch in production); flush the microtask queue.
    await new Promise((r) => setTimeout(r, 0))

    const img = editor.view.dom.querySelector('img')
    expect(img).not.toBeNull()
    expect(img?.getAttribute('src')).toBe(SIGNED_URL)

    // The load-bearing assertion: node.attrs.src — what @tiptap/markdown serializes — was
    // never touched by resolution. A save right now must still write the canonical reference,
    // not the signed URL that happens to be on screen.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const markdown = (editor as any).getMarkdown() as string
    expect(markdown).toContain(REF)
    expect(markdown).not.toContain(SIGNED_URL)
  })

  it('renders broken rather than resolving when the server omits the id (not yours / does not exist)', async () => {
    const resolveFile = vi.fn(async () => null)
    editor = mount(resolveFile)

    await new Promise((r) => setTimeout(r, 0))

    const img = editor.view.dom.querySelector('img')
    expect(img?.classList.contains('is-broken')).toBe(true)
    expect(img?.getAttribute('src')).toBeNull()
  })

  it('leaves an external image untouched — no resolver call at all', async () => {
    const resolveFile = vi.fn(async () => SIGNED_URL)
    const element = document.createElement('div')
    editor = new Editor({
      element,
      extensions: [StarterKit, ResolvingImage.configure({ resolveFile }), Markdown],
      content: `<p><img src="https://example.com/x.png" alt="ext" /></p>`,
    })

    await new Promise((r) => setTimeout(r, 0))

    expect(resolveFile).not.toHaveBeenCalled()
    const img = editor.view.dom.querySelector('img')
    expect(img?.getAttribute('src')).toBe('https://example.com/x.png')
  })
})
