import { cn, kitMessages } from '@internal/lib'
import { Search } from '@internal/ui/icons'
import { useState, type KeyboardEvent } from 'react'
import { Dialog, DialogContent, DialogTitle } from '../Dialog'
import { Icon } from '../Icon'
import { InputText } from '../input-text/InputText'
import { ScrollArea } from '../ScrollArea'
import { filterCommands } from './command-score'
import { useAllCommands, useCommandPalette } from './CommandProvider'
import type { Command } from './types'

const s = {
  // Desktop: a centred dialog pinned near the top. Phone: a bottom sheet of a fixed height — the
  // desktop offsets would push it down by the drawer's snap translate and off the screen.
  content:
    'p-0 gap-0 overflow-hidden flex flex-col max-h-[70vh] max-md:h-[75dvh] max-md:max-h-[75dvh] md:top-[20%] md:translate-y-0 md:max-w-lg',
  // The field's focus ring would box the whole header — a 2px underline in the ring colour instead.
  search:
    'border-0 border-b border-border rounded-none px-4 h-12 focus-within:border-b-primary focus-within:ring-0 focus-within:shadow-[inset_0_-2px_0_var(--color-ring)]',
  body: 'flex flex-col min-h-0 h-full',
  list: 'p-2',
  group: 'px-3 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-subtle-foreground first:pt-1',
  row: (active: boolean, disabled: boolean | undefined) =>
    cn(
      'flex items-center gap-2.5 px-3 py-2 pointer-coarse:min-h-11 rounded-md cursor-pointer select-none transition-colors',
      // The active option is where the keyboard is (aria-activedescendant), so it wears the ring.
      active && 'bg-muted ring-2 ring-inset ring-ring',
      disabled && 'opacity-50 pointer-events-none'
    ),
  rowIcon: 'text-muted-foreground shrink-0',
  rowLabel: 'flex-1 min-w-0 truncate text-sm text-foreground',
  rowHint: 'shrink-0 text-xs text-subtle-foreground',
  empty: 'px-4 py-8 text-center text-sm text-muted-foreground',
}

interface CommandPaletteProps {
  placeholder?: string
  emptyText?: string
}

/** Groups commands preserving first-seen group order; ungrouped commands render last under `''`. */
function groupCommands(commands: Command[]): { group: string; items: Command[] }[] {
  const order: string[] = []
  const byGroup = new Map<string, Command[]>()
  for (const command of commands) {
    const group = command.group ?? ''
    if (!byGroup.has(group)) {
      byGroup.set(group, [])
      order.push(group)
    }
    byGroup.get(group)!.push(command)
  }
  order.sort((a, b) => (a === '' ? 1 : b === '' ? -1 : 0))
  return order.map((group) => ({ group, items: byGroup.get(group)! }))
}

export function CommandPalette({
  placeholder = 'Type a command or search…',
  emptyText = 'No results',
}: CommandPaletteProps) {
  const { open, setOpen } = useCommandPalette()
  const allCommands = useAllCommands()
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const results = filterCommands(query, allCommands)
  const groups = groupCommands(results)

  function handleOpenChange(next: boolean) {
    setOpen(next)
    if (!next) {
      setQuery('')
      setActiveIndex(0)
    }
  }

  function runCommand(command: Command) {
    if (command.disabled) return
    handleOpenChange(false)
    command.action()
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((i) => (results.length === 0 ? 0 : (i + 1) % results.length))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => (results.length === 0 ? 0 : (i - 1 + results.length) % results.length))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const command = results[activeIndex]
      if (command) runCommand(command)
    }
  }

  const activeId = results[activeIndex] ? `command-option-${results[activeIndex].id}` : undefined

  return (
    <Dialog open={open} onOpenChange={handleOpenChange} mobileDetent="content">
      <DialogContent className={s.content}>
        <DialogTitle className="sr-only">{kitMessages().commandPalette.title}</DialogTitle>
        {/* The sheet's body wrapper is a plain block, so the list's flex-1 had nothing to fill and
            vaul read every touch-move as a sheet drag. Bound the column and opt it out of dragging
            (the grab handle above still closes the sheet). */}
        <div data-vaul-no-drag className={s.body}>
          <InputText
            icon={Search}
            value={query}
            onValueChange={(next) => {
              setQuery(next)
              setActiveIndex(0)
            }}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            aria-label={placeholder ?? kitMessages().commandPalette.search}
            className={s.search}
            autoFocus
            role="combobox"
            aria-expanded
            aria-controls="command-palette-listbox"
            aria-activedescendant={activeId}
          />
          <ScrollArea fit>
            <div id="command-palette-listbox" role="listbox" className={s.list}>
              {results.length === 0 && <div className={s.empty}>{emptyText}</div>}
              {groups.map(({ group, items }) => (
                <div key={group || '__ungrouped'}>
                  {group && <div className={s.group}>{group}</div>}
                  {items.map((command) => {
                    const index = results.indexOf(command)
                    return (
                      <div
                        key={command.id}
                        id={`command-option-${command.id}`}
                        role="option"
                        aria-selected={index === activeIndex}
                        aria-disabled={command.disabled || undefined}
                        className={s.row(index === activeIndex, command.disabled)}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => runCommand(command)}
                      >
                        {command.icon && <Icon icon={command.icon} size="sm" className={s.rowIcon} />}
                        <span className={s.rowLabel}>{command.label}</span>
                        {command.hint && <span className={s.rowHint}>{command.hint}</span>}
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          </ScrollArea>
        </div>
      </DialogContent>
    </Dialog>
  )
}
