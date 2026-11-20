import type { CSSProperties, ReactNode } from 'react'
import type { AppIcon } from '../icons'

export type TreeIcon =
  { icon: AppIcon; rawSvg?: never; className?: string } | { rawSvg: string; icon?: never; className?: string }

export type TreeIconSize = 'xs' | 'sm' | 'md' | 'lg'

export type TreeNodeState = {
  depth: number
  isExpanded: boolean
  isSelected: boolean
  isBranch: boolean
}

export type TreeProps<TNode> = {
  nodes: TNode[]
  getId: (node: TNode) => string
  getLabel: (node: TNode) => string
  getChildren?: (node: TNode) => TNode[] | undefined
  isBranch?: (node: TNode) => boolean
  isExpanded?: (node: TNode) => boolean
  isSelected?: (node: TNode) => boolean
  /** A non-interactive heading that always shows its children, at its own depth (Sidebar-style). */
  isGroupHeader?: (node: TNode) => boolean
  getIcon?: (node: TNode, state: TreeNodeState) => TreeIcon | undefined
  /** A row was picked (click, Enter or Space). Branches toggle here unless `onToggle` is given. */
  onNodeClick?: (node: TNode, state: TreeNodeState) => void
  /** A branch asked to open or close (→ / ← keys). Falls back to `onNodeClick`. */
  onToggle?: (node: TNode, state: TreeNodeState) => void
  /** Replace a row's label. Return `undefined` to keep the plain label for that row. */
  renderLabel?: (node: TNode, state: TreeNodeState) => ReactNode
  /** Drawn after a node's children. Not drawn once the tree is windowed (more than 200 lines). */
  renderAfterChildren?: (node: TNode, state: TreeNodeState) => ReactNode
  /** Wrap each row — a `ContextMenu`, a tooltip. The row must stay the wrapper's child. */
  wrapRow?: (node: TNode, row: ReactNode, state: TreeNodeState) => ReactNode
  className?: string
  rowClassName?: (node: TNode, state: TreeNodeState) => string | undefined
  rowStyle?: (node: TNode, state: TreeNodeState) => CSSProperties | undefined
  'aria-label'?: string
  indentBase?: number
  indentStep?: number
  /** The icon size at regular width. At compact width it steps up one size (`md` → `lg`). */
  iconSize?: TreeIconSize
  /**
   * `auto` (default): below `md` the rows read and tap like a phone list — taller rows, wider
   * gaps, larger icons. `dense` keeps the desktop rows at every width.
   */
  density?: 'auto' | 'dense'
  /**
   * When true, leaf rows at this level render no chevron placeholder, so their icons align
   * with group headers (Sidebar-style). Inherited by group-header children only — children of
   * regular branches keep the placeholder for indent alignment.
   */
  flushLeaves?: boolean
}
