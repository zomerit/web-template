import { AddColumnLeft, AddColumnRight, AddRowAbove, AddRowBelow, Delete, type AppIcon } from '@internal/ui/icons'
import type { ChainedCommands, Editor } from '@tiptap/core'
import { BubbleMenu } from '@tiptap/react/menus'
import type { MouseEvent } from 'react'
import { Button, IconButton, Tooltip, TooltipProvider } from '..'
import { kitMessages } from '@internal/lib'

type TableAction = { label: string; run: (chain: ChainedCommands) => ChainedCommands }
type IconAction = TableAction & { icon: AppIcon }

const ADD_ACTIONS: IconAction[] = [
  { label: 'Add row above', icon: AddRowAbove, run: (c) => c.addRowBefore() },
  { label: 'Add row below', icon: AddRowBelow, run: (c) => c.addRowAfter() },
  { label: 'Add column left', icon: AddColumnLeft, run: (c) => c.addColumnBefore() },
  { label: 'Add column right', icon: AddColumnRight, run: (c) => c.addColumnAfter() },
]

// Material Symbols has no delete-row/column glyph, so these stay worded.
const DELETE_ACTIONS: TableAction[] = [
  { label: 'Delete row', run: (c) => c.deleteRow() },
  { label: 'Delete column', run: (c) => c.deleteColumn() },
]

const DELETE_TABLE: IconAction = { label: 'Delete table', icon: Delete, run: (c) => c.deleteTable() }

const s = {
  root: 'z-popover flex flex-wrap items-center gap-0.5 rounded-lg p-0.5 bg-surface border border-border dark:border-border-strong shadow-[0_8px_24px_rgba(0,0,0,0.14)]',
  divider: 'mx-0.5 h-5 w-px bg-border',
  textButton: 'h-7 pointer-coarse:min-h-11 px-2 text-subtle-foreground hover:text-foreground',
  destructive: 'hover:text-destructive',
}

/** The `<table>` holding the cursor — the menu anchors to the table, not the caret. */
function currentTable(editor: Editor): HTMLTableElement | null {
  const { node } = editor.view.domAtPos(editor.state.selection.from)
  return (node instanceof Element ? node : node.parentElement)?.closest('table') ?? null
}

/**
 * Row/column controls, floating above a table while the cursor is inside it. Every action
 * runs on the cell holding the cursor (or the selected cells), as tiptap's table commands do.
 */
export function TableMenu({ editor }: { editor: Editor }) {
  // Every button is `type="button"`: the menu is mounted inside the editor's parent, so in a
  // form (a create dialog) a plain <button> would submit it.
  // Keep focus (and so the selection) in the editor — a focused button would blur it,
  // which hides the menu and leaves the command without a cell to act on.
  const keepFocus = (e: MouseEvent) => e.preventDefault()
  const run = (action: TableAction) => action.run(editor.chain().focus()).run()

  return (
    <BubbleMenu
      editor={editor}
      pluginKey="tableMenu"
      shouldShow={({ editor: e, view }) => e.isEditable && view.hasFocus() && e.isActive('table')}
      getReferencedVirtualElement={() => {
        const table = currentTable(editor)
        return table && { getBoundingClientRect: () => table.getBoundingClientRect() }
      }}
      // `size` keeps the bar inside its clipping ancestor: in a narrow Aside the row is wider
      // than the panel, and the panel is `overflow-hidden`, so without a max-width the last
      // buttons are cut off with no way to reach them. With `flex-wrap` they drop to a second row.
      options={{
        placement: 'top-start',
        offset: 6,
        flip: true,
        shift: { padding: 8 },
        size: {
          padding: 8,
          apply: ({ availableWidth, elements }: { availableWidth: number; elements: { floating: HTMLElement } }) => {
            elements.floating.style.maxWidth = `${Math.max(0, availableWidth)}px`
          },
        },
      }}
    >
      <TooltipProvider>
        <div role="toolbar" aria-label={kitMessages().richText.table} data-component="TableMenu" className={s.root}>
          {ADD_ACTIONS.map((action) => (
            <Tooltip key={action.label} content={action.label} side="top">
              <IconButton
                size="sm"
                iconSize="sm"
                icon={action.icon}
                aria-label={action.label}
                type="button"
                onMouseDown={keepFocus}
                onClick={() => run(action)}
              />
            </Tooltip>
          ))}
          <span className={s.divider} aria-hidden />
          {DELETE_ACTIONS.map((action) => (
            <Button
              key={action.label}
              variant="ghost"
              size="sm"
              className={s.textButton}
              type="button"
              onMouseDown={keepFocus}
              onClick={() => run(action)}
            >
              {action.label}
            </Button>
          ))}
          <Tooltip content={DELETE_TABLE.label} side="top">
            <IconButton
              size="sm"
              iconSize="sm"
              icon={DELETE_TABLE.icon}
              aria-label={DELETE_TABLE.label}
              className={s.destructive}
              type="button"
              onMouseDown={keepFocus}
              onClick={() => run(DELETE_TABLE)}
            />
          </Tooltip>
        </div>
      </TooltipProvider>
    </BubbleMenu>
  )
}
