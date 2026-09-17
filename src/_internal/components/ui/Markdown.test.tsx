import { render, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Markdown } from './Markdown'

const FILE_ID = '018f2a1c-4e7b-7a52-9c31-6d2e5b8a9f04'
const SIGNED_URL = 'https://storage.example.com/blob?token=abc123'

describe('Markdown — file references (RFC 0086 §4.2)', () => {
  it('resolves an image reference onto the rendered <img>', async () => {
    const resolveFile = vi.fn(async () => SIGNED_URL)
    render(<Markdown content={`![shot](/files/${FILE_ID})`} resolveFile={resolveFile} />)

    await waitFor(() => {
      const img = document.querySelector('img')
      expect(img).toHaveAttribute('src', SIGNED_URL)
    })
    expect(resolveFile).toHaveBeenCalledWith(FILE_ID)
  })

  it('marks an image broken when the resolver omits it', async () => {
    const resolveFile = vi.fn(async () => null)
    render(<Markdown content={`![shot](/files/${FILE_ID})`} resolveFile={resolveFile} />)

    await waitFor(() => expect(document.querySelector('img')).toHaveClass('is-broken'))
  })

  it('leaves an external image alone — no resolver call', () => {
    const resolveFile = vi.fn(async () => SIGNED_URL)
    render(<Markdown content="![ext](https://example.com/x.png)" resolveFile={resolveFile} />)

    expect(resolveFile).not.toHaveBeenCalled()
    expect(document.querySelector('img')).toHaveAttribute('src', 'https://example.com/x.png')
  })

  it('resolves a file link only on click, not eagerly — opening the tab inside the gesture', async () => {
    const resolveFile = vi.fn(async () => SIGNED_URL)
    const opened = { opener: {} as unknown, location: { replace: vi.fn() }, close: vi.fn() }
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => opened as unknown as Window)

    render(<Markdown content={`[report.pdf](/files/${FILE_ID})`} resolveFile={resolveFile} />)
    expect(resolveFile).not.toHaveBeenCalled()

    document.querySelector('a')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))

    // Synchronously, before the resolver has answered — a popup blocker only trusts a
    // `window.open` that happens inside the click itself.
    expect(openSpy).toHaveBeenCalledWith('', '_blank')
    expect(opened.opener).toBeNull()

    await waitFor(() => expect(resolveFile).toHaveBeenCalledWith(FILE_ID))
    await waitFor(() => expect(opened.location.replace).toHaveBeenCalledWith(SIGNED_URL))

    openSpy.mockRestore()
  })

  it('closes the tab it opened when the link resolves to nothing', async () => {
    const resolveFile = vi.fn(async () => null)
    const opened = { opener: {} as unknown, location: { replace: vi.fn() }, close: vi.fn() }
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => opened as unknown as Window)

    render(<Markdown content={`[report.pdf](/files/${FILE_ID})`} resolveFile={resolveFile} />)
    document.querySelector('a')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))

    await waitFor(() => expect(opened.close).toHaveBeenCalled())
    expect(opened.location.replace).not.toHaveBeenCalled()

    openSpy.mockRestore()
  })

  it('does nothing when resolveFile is absent — today’s behaviour', () => {
    render(<Markdown content={`![shot](/files/${FILE_ID})`} />)
    expect(document.querySelector('img')).toHaveAttribute('src', `/files/${FILE_ID}`)
  })
  describe('sanitizing', () => {
    it('drops script, event handlers and javascript: URLs from raw HTML in the source', () => {
      const { container } = render(
        <Markdown
          content={
            'Hi <img src="x" onerror="alert(1)"> <script>alert(2)</script> [link](javascript:alert(3)) <iframe src="https://evil.example"></iframe>'
          }
        />
      )
      const html = container.innerHTML
      expect(html).not.toContain('onerror')
      expect(html).not.toContain('<script')
      expect(html).not.toContain('javascript:')
      expect(html).not.toContain('<iframe')
    })

    it('keeps what markdown renders — links, images, tables, task lists', () => {
      const { container } = render(
        <Markdown
          content={
            '[docs](https://example.com) ![logo](/files/0190a3c4-0000-7000-8000-000000000000)\n\n| a |\n|---|\n| 1 |\n\n- [x] done'
          }
        />
      )
      expect(container.querySelector('a[href="https://example.com"]')).not.toBeNull()
      expect(container.querySelector('img[src^="/files/"]')).not.toBeNull()
      expect(container.querySelector('table')).not.toBeNull()
      expect(container.querySelector('input[type="checkbox"]')).not.toBeNull()
    })
  })
})
