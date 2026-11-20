import { useEffect, useRef, useState } from 'react'
import { EditorContent, useEditor, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import { Table as BaseTable, TableCell, TableHeader, TableRow } from '@tiptap/extension-table'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import { Extension, type MarkdownToken } from '@tiptap/core'
import { Markdown } from '@tiptap/markdown'
import { cn, useFileInput, type FileUrlResolver, kitMessages } from '@internal/lib'
import { FileInput, Text } from '../index'
import { SlashCommand, type SlashUploadKind } from './SlashCommand'
import { TableMenu } from './TableMenu'
import { ResolvingImage } from './resolving-image'
import { BlockGap } from './block-gap'

// Tables are inserted without a header row, but markdown has no headerless table: tiptap writes
// one as an empty `|   |   |` header line. Read a header row whose cells are all blank back as
// no header, so a save→load cycle doesn't grow an empty header row on top of the table.
const Table = BaseTable.extend({
  parseMarkdown(token, helpers) {
    const header = token.header as { tokens?: MarkdownToken[] }[] | undefined
    const blankHeader = header?.every((cell) => !cell.tokens?.some((t) => t.raw?.trim()))
    return this.parent?.(blankHeader ? { ...token, header: undefined } : token, helpers)
  },
})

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

export interface RichTextEditorProps {
  value: string
  onChange?: (markdown: string) => void
  readOnly?: boolean
  placeholder?: string
  /**
   * Accessible name for the editing surface. The editor is a contenteditable, so a placeholder
   * is decorative text inside it, not an attribute a screen reader announces — a field with no
   * visible label needs this or it is announced as an unnamed text box.
   */
  'aria-label'?: string
  className?: string
  /**
   * Upload a pasted/dropped/picked file and return the reference to insert. Absent → no upload
   * affordances (toolbar, slash items, paste/drop handlers) — exactly today's editor.
   */
  onUpload?: (file: File) => Promise<{ ref: string; alt?: string }>
  /**
   * Which upload affordances the field offers — `'image'`, `'file'`, or both. Opt-in on
   * purpose: the default is none, so a rich text field never invites a picture or an
   * attachment unless the app asked for one. `onUpload` is still required; without that port
   * nothing is offered whatever this lists.
   */
  uploads?: SlashUploadKind[]
  /**
   * Turn a `/files/<id>` reference into a readable URL. Absent → references render broken, by
   * design (RFC 0086 §4.1).
   */
  resolveFile?: FileUrlResolver
}

/**
 * Paste and drop honour the same opt-in as the slash menu: an image needs `'image'`, anything
 * else needs `'file'`. Without the matching kind the drop falls through to ProseMirror, which
 * is the pre-upload behaviour.
 */
function uploadable(files: File[], accepts: { acceptsImages: boolean; acceptsFiles: boolean }): File[] {
  return files.filter((file) => (file.type.startsWith('image/') ? accepts.acceptsImages : accepts.acceptsFiles))
}

type UploadStatus = { id: number; filename: string; error?: string }

let nextUploadStatusId = 0

export function RichTextEditor({
  value,
  onChange,
  readOnly = false,
  placeholder = "Type '/' for block types…",
  'aria-label': ariaLabel,
  className,
  onUpload,
  uploads = [],
  resolveFile,
}: RichTextEditorProps) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleUpdate = ({ editor }: any) => {
    onChange?.(editor.getMarkdown())
  }

  // The tiptap extensions below are built once, inside `useEditor` — they must never close
  // over `onUpload`/`resolveFile` directly, or they would keep using whichever function
  // identity existed on the first render.
  const acceptsImages = !!onUpload && uploads.includes('image')
  const acceptsFiles = !!onUpload && uploads.includes('file')
  const enabledUploads: SlashUploadKind[] = [
    ...(acceptsImages ? (['image'] as const) : []),
    ...(acceptsFiles ? (['file'] as const) : []),
  ]

  const portsRef = useRef({ onUpload, resolveFile, acceptsImages, acceptsFiles })
  useEffect(() => {
    portsRef.current = { onUpload, resolveFile, acceptsImages, acceptsFiles }
  })

  const [uploadStatuses, setUploadStatuses] = useState<UploadStatus[]>([])
  const imageFile = useFileInput()
  const anyFile = useFileInput()
  const pendingPos = useRef<number | null>(null)

  const insertUpload = async (targetEditor: Editor, pos: number, file: File) => {
    const upload = portsRef.current.onUpload
    if (!upload) return

    const id = nextUploadStatusId++
    setUploadStatuses((prev) => [...prev, { id, filename: file.name }])

    try {
      const { ref, alt } = await upload(file)
      const { schema, doc } = targetEditor.view.state
      const isImage = file.type.startsWith('image/')
      const node = isImage
        ? schema.nodes.image.create({ src: ref, alt: alt ?? file.name })
        : schema.text(alt ?? file.name, [schema.marks.link.create({ href: ref })])
      const insertPos = Math.min(pos, doc.content.size)
      targetEditor.view.dispatch(targetEditor.view.state.tr.insert(insertPos, node))
      setUploadStatuses((prev) => prev.filter((s) => s.id !== id))
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Upload failed.'
      setUploadStatuses((prev) => prev.map((s) => (s.id === id ? { ...s, error: message } : s)))
      setTimeout(() => setUploadStatuses((prev) => prev.filter((s) => s.id !== id)), 5000)
    }
  }

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: { autolink: true, openOnClick: false } }),
      Placeholder.configure({ placeholder }),
      // Not a render-time read: tiptap calls `resolveFile` later, per image, when the node
      // view resolves — never synchronously here. Extensions are built once (deps=[] below), so
      // this must go through the ref rather than close over the `resolveFile` prop directly.
      // eslint-disable-next-line react-hooks/refs
      ResolvingImage.configure({
        resolveFile: (fileId: string) => portsRef.current.resolveFile?.(fileId) ?? Promise.resolve(null),
      }),
      TaskList,
      TaskItem.configure({ nested: false }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
      Markdown,
      ListIndentLimit,
      BlockGap,
      // Same as above — `onUpload` here is only invoked from a real slash-menu selection,
      // never during render.
      // eslint-disable-next-line react-hooks/refs
      SlashCommand.configure({
        uploads: enabledUploads,
        onUpload: onUpload
          ? (kind: SlashUploadKind) => {
              pendingPos.current = editor?.state.selection.from ?? null
              if (kind === 'image') imageFile.open()
              else anyFile.open()
            }
          : null,
      }),
    ],
    content: value,
    // Parse through @tiptap/markdown, not through HTML. `getMarkdown()` writes the blank lines
    // an author typed with Enter as empty paragraphs (`a\n\n\n\nb`, then `&nbsp;` for each
    // further one in a run), but HTML has no empty paragraph for `marked` to produce, so
    // routing the value back in through it collapsed every blank line on reload. The
    // extension's own parser restores them, which makes the round-trip stable.
    contentType: 'markdown',
    editable: !readOnly,
    onUpdate: handleUpdate,
    // `attributes` replaces ProseMirror's own set on the editable node, so `role` is restated
    // here — without it the surface drops out of the a11y tree as an unnamed generic.
    editorProps: {
      ...(ariaLabel ? { attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': ariaLabel } } : {}),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      handlePaste: (view: any, event: ClipboardEvent) => {
        const files = uploadable(Array.from(event.clipboardData?.files ?? []), portsRef.current)
        if (!files.length || !portsRef.current.onUpload) return false
        event.preventDefault()
        const pos = view.state.selection.from
        for (const file of files) void insertUpload(editor!, pos, file)
        return true
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      handleDrop: (view: any, event: DragEvent, _slice: unknown, moved: boolean) => {
        if (moved) return false
        const files = uploadable(Array.from(event.dataTransfer?.files ?? []), portsRef.current)
        if (!files.length || !portsRef.current.onUpload) return false
        const coords = view.posAtCoords({ left: event.clientX, top: event.clientY })
        if (coords == null) return false
        event.preventDefault()
        for (const file of files) void insertUpload(editor!, coords.pos, file)
        return true
      },
    },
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
  //
  // Both effects also skip a destroyed editor. `useEditor` builds the editor during render and
  // destroys it on a 1ms timer unless its own mount effect cancels that first; when effects run
  // in a later task than the render (a tree that resolved under Suspense, then StrictMode's
  // re-run), the timer wins and these effects hold a dead instance whose `commands` is null.
  // `useEditor` creates the replacement in that same effect pass, and the render it triggers
  // re-runs these effects (the `editor` dep changed) with the live one.
  useEffect(() => {
    if (!editor || editor.isDestroyed || editor.isFocused) return
    if (value === editor.getMarkdown()) return
    editor.commands.setContent(value, { emitUpdate: false, contentType: 'markdown' })
  }, [value, editor])

  // Keep editable in sync with readOnly prop
  useEffect(() => {
    if (!editor || editor.isDestroyed) return
    editor.setEditable(!readOnly)
  }, [readOnly, editor])

  const handlePicked = (files: File[]) => {
    if (!editor) return
    const pos = pendingPos.current ?? editor.state.selection.from
    for (const file of files) void insertUpload(editor, pos, file)
  }

  return (
    <div className={cn('rich-editor', className)}>
      <EditorContent editor={editor} className={cn('rich-editor__content text-foreground', !readOnly && 'min-h-32')} />
      {/* Keyed per editor instance: tiptap's BubbleMenu detaches its element a frame after
          unregistering, so reusing that element for a new editor could pull the menu off the
          page while the plugin still counts it as shown. */}
      {editor && !readOnly && <TableMenu key={editor.instanceId} editor={editor} />}
      {acceptsImages && <FileInput ref={imageFile.ref} accept="image/*" onFiles={handlePicked} />}
      {acceptsFiles && <FileInput ref={anyFile.ref} onFiles={handlePicked} />}
      {uploadStatuses.map((status) => (
        <Text key={status.id} as="p" role="caption" className={status.error ? 'text-destructive' : undefined}>
          {status.error ? status.error : kitMessages().richText.uploading(status.filename)}
        </Text>
      ))}
    </div>
  )
}
