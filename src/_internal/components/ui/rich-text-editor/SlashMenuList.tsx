import { cn, kitMessages } from '@internal/lib'
import { Icon } from '..'
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import type { AppIcon } from '@internal/ui/icons'
import { type ChainedCommands } from '@tiptap/core'

// Each command extends an already-focused chain that has *also* deleted the "/query"
// text (see the Suggestion `command` in SlashCommand.tsx). It must NOT call `.run()` — the
// wrapper runs the whole thing as a SINGLE transaction so only one onUpdate fires. Two
// transactions (delete + format) emit two onChange events, and the controlled
// `value` round-trip resolves them out of order, reverting the block format.
export type CommandFn = (chain: ChainedCommands) => ChainedCommands

export type SlashItem = {
  title: string
  desc: string
  icon: AppIcon
  command: CommandFn
  /** Set for the upload items — the extension opens a file picker after `command` runs. */
  upload?: 'image' | 'file'
}

export interface SlashMenuListRef {
  onKeyDown: (props: { event: KeyboardEvent }) => boolean
}

const s = {
  root: 'rounded-xl p-1.5 min-w-[248px] max-h-80 overflow-y-auto bg-surface border border-border dark:border-border-strong shadow-[0_12px_40px_rgba(0,0,0,0.18)]',
  header: 'px-2.5 pb-1.5 pt-1 text-[11px] font-medium tracking-widest uppercase text-subtle-foreground select-none',
  item: (active: boolean) =>
    cn(
      'flex items-center gap-2.5 px-2 py-1.5 pointer-coarse:min-h-11 rounded-lg cursor-pointer transition-colors duration-fast select-none',
      // The highlighted row is where the arrow keys are, so it wears the focus ring.
      active ? 'bg-muted ring-2 ring-inset ring-ring' : ''
    ),
  iconWrap: (active: boolean) =>
    cn(
      'w-8 h-8 rounded-[7px] flex items-center justify-center shrink-0 border border-border dark:border-border-strong transition-colors',
      active ? 'bg-surface' : 'bg-muted'
    ),
  icon: 'text-[15px] text-muted-foreground',
  label: 'text-sm font-medium leading-tight text-foreground',
  desc: 'text-xs leading-tight text-subtle-foreground',
  empty: 'px-3.5 py-2.5 text-sm text-subtle-foreground',
}

export const SlashMenuList = forwardRef<SlashMenuListRef, { items: SlashItem[]; command: (item: SlashItem) => void }>(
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
          <p className={s.empty}>{kitMessages().common.noResults}</p>
        </div>
      )

    return (
      <div className={s.root} ref={scrollRef} role="listbox" aria-label={kitMessages().richText.turnInto}>
        <p className={s.header} aria-hidden>
          {kitMessages().richText.turnInto}
        </p>
        {items.map((item, i) => (
          <div
            key={item.title}
            ref={(el) => {
              itemRefs.current[i] = el
            }}
            role="option"
            aria-selected={i === selected}
            className={s.item(i === selected)}
            onMouseEnter={() => setSelected(i)}
            onMouseDown={(e) => {
              e.preventDefault()
              command(item)
            }}
          >
            <div aria-hidden className={s.iconWrap(i === selected)}>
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
