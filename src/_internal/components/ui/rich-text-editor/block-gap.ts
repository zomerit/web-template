import { Extension } from '@tiptap/core'

/** Blocks the caret can enter, so the gap cursor never offers a place beside them on its own. */
const BLOCKS = ['blockquote', 'codeBlock']

/**
 * Lets the gap cursor sit beside a quote or a code block, as it already does beside a table or an
 * image. Without it there is no place to put the caret between two such blocks in a row, or above
 * one that opens the document, so nothing can be typed there. With it, a click in the space
 * between them (or an arrow key out of one) shows the gap cursor, and typing or Enter starts a
 * paragraph in that place.
 */
export const BlockGap = Extension.create({
  name: 'blockGap',

  extendNodeSchema(extension) {
    return BLOCKS.includes(extension.name) ? { createGapCursor: true } : {}
  },
})
