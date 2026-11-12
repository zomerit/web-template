import { Editor } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { GapCursor } from '@tiptap/pm/gapcursor'
import type { ResolvedPos } from '@tiptap/pm/model'
import { describe, expect, it } from 'vitest'
import { BlockGap } from './block-gap'

// `valid` is the check the gap cursor plugin itself runs; its typings leave it out as internal.
const gapAllowedAt = (pos: ResolvedPos) => (GapCursor as unknown as { valid(pos: ResolvedPos): boolean }).valid(pos)

const TWO_QUOTES = '<blockquote><p>one</p></blockquote><blockquote><p>two</p></blockquote>'

/** Whether the gap cursor may sit at the boundary after the document's first block. */
function gapAfterFirstBlock(content: string, extensions = [StarterKit, BlockGap]) {
  const editor = new Editor({ extensions, content })
  const { doc } = editor.state
  const valid = gapAllowedAt(doc.resolve(doc.firstChild!.nodeSize))
  editor.destroy()
  return valid
}

describe('BlockGap', () => {
  it('offers a place between two quotes in a row', () => {
    expect(gapAfterFirstBlock(TWO_QUOTES)).toBe(true)
  })

  it('offers a place above a quote that opens the document', () => {
    const editor = new Editor({ extensions: [StarterKit, BlockGap], content: TWO_QUOTES })
    expect(gapAllowedAt(editor.state.doc.resolve(0))).toBe(true)
    editor.destroy()
  })

  it('offers a place between a quote and a code block', () => {
    expect(gapAfterFirstBlock('<blockquote><p>one</p></blockquote><pre><code>two</code></pre>')).toBe(true)
  })

  it('offers none beside a paragraph, where the caret already goes', () => {
    expect(gapAfterFirstBlock('<blockquote><p>one</p></blockquote><p>two</p>')).toBe(false)
  })

  it('is what makes the difference: without it two quotes have no place between them', () => {
    expect(gapAfterFirstBlock(TWO_QUOTES, [StarterKit])).toBe(false)
  })
})
