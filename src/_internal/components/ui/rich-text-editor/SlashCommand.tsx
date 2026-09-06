import { ReactRenderer } from '@tiptap/react'
import { Extension } from '@tiptap/core'
import Suggestion from '@tiptap/suggestion'
import tippy from 'tippy.js'
import {
  FormatAlignLeft,
  FormatH1,
  FormatH2,
  FormatListBulleted,
  FormatListNumbered,
  TaskAlt,
  FormatQuote,
  CodeBlocks,
  HorizontalRule,
  Table,
  Image,
  Link,
  AttachFile,
} from '@internal/ui/icons'
import { SlashMenuList, type SlashItem, type SlashMenuListRef } from './SlashMenuList'
// ─── Items ────────────────────────────────────────────────────────────────────

/** `upload` set on an item means: run `command` (a no-op format-wise), then open the picker. */
export type SlashUploadKind = 'image' | 'file'

const UPLOAD_ITEMS: Record<SlashUploadKind, SlashItem> = {
  image: {
    title: 'Upload image',
    desc: 'Add an image from your device',
    icon: Image,
    upload: 'image',
    command: (c) => c,
  },
  file: {
    title: 'Attach file',
    desc: 'Add a file from your device',
    icon: AttachFile,
    upload: 'file',
    command: (c) => c,
  },
}

/**
 * `uploads` lists the upload kinds the field was explicitly given. Empty (the default) leaves
 * the menu with block types only — there is deliberately no "image by URL" item, because a
 * publicly reachable image URL is the rare case, and the one it produces is an off-site
 * reference nothing in the product owns.
 */
export function slashItems(uploads: SlashUploadKind[]): SlashItem[] {
  return [
    { title: 'Text', desc: 'Plain paragraph', icon: FormatAlignLeft, command: (c) => c.setParagraph() },
    { title: 'Heading 1', desc: 'Large section heading', icon: FormatH1, command: (c) => c.setHeading({ level: 1 }) },
    { title: 'Heading 2', desc: 'Medium section heading', icon: FormatH2, command: (c) => c.setHeading({ level: 2 }) },
    { title: 'Bullet list', desc: 'Unordered list', icon: FormatListBulleted, command: (c) => c.toggleBulletList() },
    {
      title: 'Numbered list',
      desc: 'Ordered list',
      icon: FormatListNumbered,
      command: (c) => c.toggleOrderedList(),
    },
    { title: 'Check list', desc: 'Interactive checklist', icon: TaskAlt, command: (c) => c.toggleTaskList() },
    {
      title: 'Table',
      desc: 'Simple data table',
      icon: Table,
      command: (c) => c.insertTable({ rows: 3, cols: 3, withHeaderRow: true }),
    },
    { title: 'Quote', desc: 'Callout or citation', icon: FormatQuote, command: (c) => c.toggleBlockquote() },
    { title: 'Code block', desc: 'Monospace code', icon: CodeBlocks, command: (c) => c.toggleCodeBlock() },
    ...uploads.map((kind) => UPLOAD_ITEMS[kind]),
    {
      title: 'Link',
      desc: 'Add hyperlink to text',
      icon: Link,
      command: (c) => {
        const url = window.prompt('Link URL')
        return url ? c.setLink({ href: url }) : c
      },
    },
    { title: 'Divider', desc: 'Horizontal separator', icon: HorizontalRule, command: (c) => c.setHorizontalRule() },
  ]
}

// ─── TipTap extension ─────────────────────────────────────────────────────────

export const SlashCommand = Extension.create({
  name: 'slashCommand',

  addOptions() {
    return {
      uploads: [] as SlashUploadKind[],
      onUpload: null as ((kind: SlashUploadKind) => void) | null,
    }
  },

  addProseMirrorPlugins() {
    const items = slashItems(this.options.onUpload ? this.options.uploads : [])

    return [
      Suggestion({
        editor: this.editor,
        char: '/',
        allowSpaces: false,

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        items: ({ query }: any) =>
          items.filter(
            (item) =>
              item.title.toLowerCase().includes((query as string).toLowerCase()) ||
              item.desc.toLowerCase().includes((query as string).toLowerCase())
          ),

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        command: ({ editor, range, props }: any) => {
          const item = props as SlashItem
          // One transaction: drop the "/query" text and apply the block format
          // together, so a single onUpdate/onChange fires (no out-of-order race).
          const chain = editor.chain().focus().deleteRange(range)
          item.command(chain).run()
          if (item.upload) this.options.onUpload?.(item.upload)
        },

        render: () => {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          let component: ReactRenderer<SlashMenuListRef, any>
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          let popup: any[]

          return {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            onStart(props: any) {
              component = new ReactRenderer(SlashMenuList, {
                props,
                editor: props.editor,
              })
              popup = tippy('body', {
                getReferenceClientRect: props.clientRect,
                appendTo: () => document.body,
                content: component.element,
                showOnCreate: true,
                interactive: true,
                trigger: 'manual',
                placement: 'bottom-start',
                theme: 'slash-menu',
                arrow: false,
                offset: [0, 6],
                maxWidth: 'none',
              })
            },

            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            onUpdate(props: any) {
              component.updateProps(props)
              popup[0]?.setProps({ getReferenceClientRect: props.clientRect })
            },

            onKeyDown(props: { event: KeyboardEvent }) {
              if (props.event.key === 'Escape') {
                popup[0]?.hide()
                return true
              }
              return component.ref?.onKeyDown(props) ?? false
            },

            onExit() {
              popup[0]?.destroy()
              component.destroy()
            },
          }
        },
      }),
    ]
  },
})
