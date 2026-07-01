import { useEffect } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import { Image } from '@tiptap/extension-image'
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import { Extension } from '@tiptap/core'
import { Markdown } from '@tiptap/markdown'
import { marked } from 'marked'
import { cn } from '@/lib'
import { SlashCommand } from './SlashCommand'

// Prevents list nesting beyond 2 levels by intercepting Tab in list items.
const ListIndentLimit = Extension.create({
  name: 'listIndentLimit',
  addKeyboardShortcuts() {
    return {
      Tab: () => {
        const { state } = this.editor
        const { $from } = state.selection
        let depth = 0
        for (let d = $from.depth; d > 0; d--) {
          if ($from.node(d).type.name === 'listItem') depth++
        }
        if (depth >= 2) return true // block further indenting
        return this.editor.commands.sinkListItem('listItem')
      },
    }
  },
})

// Converts markdown to HTML for TipTap's initial content parser.
// @tiptap/markdown serializes back to markdown via editor.getMarkdown();
// marked handles the input direction since it's simpler than configuring
// the extension's content-type option at construction time.
function mdToHtml(md: string): string {
  if (!md?.trim()) return ''
  return marked(md, { async: false }) as string
}

export interface RichTextEditorProps {
  value: string
  onChange?: (markdown: string) => void
  readOnly?: boolean
  placeholder?: string
  className?: string
}

export function RichTextEditor({
  value,
  onChange,
  readOnly = false,
  placeholder = "Type '/' for block types…",
  className,
}: RichTextEditorProps) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleUpdate = ({ editor }: any) => {
    onChange?.(editor.getMarkdown())
  }

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: { autolink: true, openOnClick: false } }),
      Placeholder.configure({ placeholder }),
      Image,
      TaskList,
      TaskItem.configure({ nested: false }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
      Markdown,
      ListIndentLimit,
      SlashCommand,
    ],
    content: mdToHtml(value),
    editable: !readOnly,
    onUpdate: handleUpdate,
  })

  // Re-parse when the value changes externally (e.g. selecting a different task).
  //
  // Two guards prevent a feedback loop with the controlled `value`:
  //  1. Skip while the editor is focused — the parent echoes each edit back into
  //     `value` asynchronously (and may normalize the markdown), so re-parsing
  //     during active editing would reset the document and cursor (this caused
  //     block-format changes like "/" → Heading to revert mid-edit).
  //  2. `emitUpdate: false` — applying an external value must NOT fire onUpdate.
  //     Otherwise setContent → onChange → store → new `value` → setContent … loops
  //     forever, because the markdown round-trip (getMarkdown ↔ marked) and the
  //     server's normalization mean `value` never settles. The value came *from*
  //     the parent, so echoing it back is both wrong and the source of the loop.
  useEffect(() => {
    if (!editor || editor.isFocused) return
    if (value === editor.getMarkdown()) return
    editor.commands.setContent(mdToHtml(value), { emitUpdate: false })
  }, [value, editor])

  // Keep editable in sync with readOnly prop
  useEffect(() => {
    editor?.setEditable(!readOnly)
  }, [readOnly, editor])

  return (
    <div className={cn('rich-editor', className)}>
      <EditorContent
        editor={editor}
        className={cn('rich-editor__content text-zinc-700 dark:text-zinc-300', !readOnly && 'min-h-32')}
      />
    </div>
  )
}
