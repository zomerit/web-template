import { cn } from '@/lib'
import { Icon } from '..'
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { ReactRenderer } from '@tiptap/react'
import { Extension } from '@tiptap/core'
import { type ChainedCommands } from '@tiptap/core'
import Suggestion from '@tiptap/suggestion'
import tippy from 'tippy.js'
import type { AppIcon } from '@internal/ui/icons'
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
} from '@internal/ui/icons'
// ─── Items ────────────────────────────────────────────────────────────────────

// Each command extends an already-focused chain that has *also* deleted the "/query"
// text (see the Suggestion `command` below). It must NOT call `.run()` — the wrapper
// runs the whole thing as a SINGLE transaction so only one onUpdate fires. Two
// transactions (delete + format) emit two onChange events, and the controlled
// `value` round-trip resolves them out of order, reverting the block format.
type CommandFn = (chain: ChainedCommands) => ChainedCommands

type SlashItem = {
  title: string
  desc: string
  icon: AppIcon
  command: CommandFn
}

const SLASH_ITEMS: SlashItem[] = [
  { title: 'Text', desc: 'Plain paragraph', icon: FormatAlignLeft, command: (c) => c.setParagraph() },
  { title: 'Heading 1', desc: 'Large section heading', icon: FormatH1, command: (c) => c.setHeading({ level: 1 }) },
  { title: 'Heading 2', desc: 'Medium section heading', icon: FormatH2, command: (c) => c.setHeading({ level: 2 }) },
  { title: 'Bullet list', desc: 'Unordered list', icon: FormatListBulleted, command: (c) => c.toggleBulletList() },
  { title: 'Numbered list', desc: 'Ordered list', icon: FormatListNumbered, command: (c) => c.toggleOrderedList() },
  { title: 'Check list', desc: 'Interactive checklist', icon: TaskAlt, command: (c) => c.toggleTaskList() },
  {
    title: 'Table',
    desc: 'Simple data table',
    icon: Table,
    command: (c) => c.insertTable({ rows: 3, cols: 3, withHeaderRow: true }),
  },
  { title: 'Quote', desc: 'Callout or citation', icon: FormatQuote, command: (c) => c.toggleBlockquote() },
  { title: 'Code block', desc: 'Monospace code', icon: CodeBlocks, command: (c) => c.toggleCodeBlock() },
  {
    title: 'Image',
    desc: 'Embed image by URL',
    icon: Image,
    command: (c) => {
      const url = window.prompt('Image URL')
      return url ? c.setImage({ src: url }) : c
    },
  },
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

// ─── Menu list component (rendered inside tippy) ──────────────────────────────

const s = {
  root: 'rounded-xl p-1.5 min-w-[248px] max-h-80 overflow-y-auto bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 shadow-[0_12px_40px_rgba(0,0,0,0.18)]',
  header: 'px-2.5 pb-1.5 pt-1 text-[11px] font-medium tracking-widest uppercase text-zinc-400 select-none',
  item: (active: boolean) =>
    cn(
      'flex items-center gap-2.5 px-2 py-1.5 rounded-lg cursor-pointer transition-colors duration-100 select-none',
      active ? 'bg-zinc-100 dark:bg-zinc-800' : ''
    ),
  iconWrap: (active: boolean) =>
    cn(
      'w-8 h-8 rounded-[7px] flex items-center justify-center shrink-0 border border-zinc-200 dark:border-zinc-700 transition-colors',
      active ? 'bg-white dark:bg-zinc-900' : 'bg-zinc-100 dark:bg-zinc-800'
    ),
  icon: 'text-[15px] text-zinc-500 dark:text-zinc-400',
  label: 'text-sm font-medium leading-tight text-zinc-900 dark:text-zinc-100',
  desc: 'text-xs leading-tight text-zinc-400',
  empty: 'px-3.5 py-2.5 text-sm text-zinc-400',
}

interface SlashMenuListRef {
  onKeyDown: (props: { event: KeyboardEvent }) => boolean
}

const SlashMenuList = forwardRef<SlashMenuListRef, { items: SlashItem[]; command: (item: SlashItem) => void }>(
  ({ items, command }, ref) => {
    const [selected, setSelected] = useState(0)
    const scrollRef = useRef<HTMLDivElement>(null)
    const itemRefs = useRef<(HTMLDivElement | null)[]>([])

    useEffect(() => {
      setSelected(0)
    }, [items])

    useEffect(() => {
      itemRefs.current[selected]?.scrollIntoView({ block: 'nearest' })
    }, [selected])

    useImperativeHandle(ref, () => ({
      onKeyDown({ event }) {
        if (event.key === 'ArrowUp') {
          setSelected((i) => (i - 1 + items.length) % items.length)
          return true
        }
        if (event.key === 'ArrowDown') {
          setSelected((i) => (i + 1) % items.length)
          return true
        }
        if (event.key === 'Enter') {
          if (items[selected]) command(items[selected])
          return true
        }
        return false
      },
    }))

    if (!items.length)
      return (
        <div className={s.root}>
          <p className={s.empty}>No results</p>
        </div>
      )

    return (
      <div className={s.root} ref={scrollRef}>
        <p className={s.header}>Turn into</p>
        {items.map((item, i) => (
          <div
            key={item.title}
            ref={(el) => {
              itemRefs.current[i] = el
            }}
            className={s.item(i === selected)}
            onMouseEnter={() => setSelected(i)}
            onMouseDown={(e) => {
              e.preventDefault()
              command(item)
            }}
          >
            <div className={s.iconWrap(i === selected)}>
              <Icon icon={item.icon} size="sm" className={s.icon} />
            </div>
            <div>
              <p className={s.label}>{item.title}</p>
              <p className={s.desc}>{item.desc}</p>
            </div>
          </div>
        ))}
      </div>
    )
  }
)
SlashMenuList.displayName = 'SlashMenuList'

// ─── TipTap extension ─────────────────────────────────────────────────────────

export const SlashCommand = Extension.create({
  name: 'slashCommand',

  addProseMirrorPlugins() {
    return [
      Suggestion({
        editor: this.editor,
        char: '/',
        allowSpaces: false,

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        items: ({ query }: any) =>
          SLASH_ITEMS.filter(
            (item) =>
              item.title.toLowerCase().includes((query as string).toLowerCase()) ||
              item.desc.toLowerCase().includes((query as string).toLowerCase())
          ),

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        command: ({ editor, range, props }: any) => {
          // One transaction: drop the "/query" text and apply the block format
          // together, so a single onUpdate/onChange fires (no out-of-order race).
          const chain = editor.chain().focus().deleteRange(range)
          ;(props as SlashItem).command(chain).run()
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
