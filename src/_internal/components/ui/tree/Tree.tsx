import { cn, useLayoutClass } from '@internal/lib'
import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Icon } from '../Icon'
import { KeyboardArrowDown } from '../icons'
import { Box } from '../layout/Box'
import { Text } from '../typography/Text'
import type { TreeIconSize, TreeNodeState, TreeProps } from './types'
import { tourAnchor } from '../../tour/anchors'

const ICON_PX: Record<TreeIconSize, number> = { xs: 12, sm: 16, md: 20, lg: 24 }
const STEP_UP: Record<TreeIconSize, TreeIconSize> = { xs: 'sm', sm: 'md', md: 'lg', lg: 'lg' }

const s = {
  // Phone (density auto): the tree is often the whole screen, so its rows read and tap like a
  // list — wider gaps, taller rows; Text's body role already steps up to 17px there.
  root: (auto: boolean) => cn('flex flex-col gap-0.5 py-1', auto && 'max-md:gap-1'),
  group: (auto: boolean) => cn('flex flex-col gap-0.5', auto && 'max-md:gap-1'),
  row: (selected: boolean, auto: boolean) =>
    cn(
      'group flex items-center gap-2 w-full text-left py-1 pr-2 rounded-md cursor-pointer select-none',
      'pointer-coarse:min-h-11 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
      'transition-colors duration-150',
      auto && 'max-md:py-2.5',
      selected ? 'bg-primary-subtle text-primary-subtle-foreground' : 'text-foreground hover:bg-muted'
    ),
  chevron: (expanded: boolean) =>
    cn('shrink-0 -mx-0.5 text-muted-foreground motion-safe:transition-transform', !expanded && '-rotate-90'),
  chevronPlaceholder: 'w-4 shrink-0',
  icon: 'shrink-0',
  rawIcon: 'shrink-0 inline-flex [&>svg]:w-full [&>svg]:h-full',
  label: 'truncate flex-1',
  groupHeader: 'flex items-center gap-2 pt-4 pb-1 pr-2 uppercase tracking-widest select-none truncate first:pt-1',
}

type Entry<TNode> = { node: TNode; state: TreeNodeState }

/**
 * A hierarchy of rows — files, schema objects, nested categories. Controlled: the caller owns
 * which branches are open and which row is selected; the tree draws them, follows the
 * WAI-ARIA tree pattern (one tab stop, arrow keys) and grows its rows into a phone list below
 * `md`.
 */
export function Tree<TNode>(props: TreeProps<TNode>) {
  const { nodes, getId, getChildren, isBranch, isExpanded, isSelected, isGroupHeader } = props
  const { onNodeClick, onToggle, className, density = 'auto', iconSize = 'md' } = props
  const rootRef = useRef<HTMLDivElement>(null)
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const compact = useLayoutClass().widthClass === 'compact'
  const auto = density === 'auto'

  // Every visible, focusable row in order — for the roving tab stop and the keys.
  const entries = new Map<string, Entry<TNode>>()
  const walk = (level: TNode[], depth: number) => {
    for (const node of level) {
      const children = getChildren?.(node)
      if (isGroupHeader?.(node)) {
        if (children) walk(children, depth)
        continue
      }
      const branch = isBranch?.(node) ?? Boolean(children?.length)
      const expanded = branch && Boolean(isExpanded?.(node))
      const selected = Boolean(isSelected?.(node))
      entries.set(getId(node), { node, state: { depth, isExpanded: expanded, isSelected: selected, isBranch: branch } })
      if (expanded && children) walk(children, depth + 1)
    }
  }
  walk(nodes, 0)

  const ids = [...entries.keys()]
  const tabStop =
    (focusedId && entries.has(focusedId) ? focusedId : null) ??
    ids.find((id) => entries.get(id)!.state.isSelected) ??
    ids[0]

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const row = e.target as HTMLElement
    // Only keys pressed on a row itself — an input inside one (a rename) keeps its own keys.
    if (row.getAttribute('role') !== 'treeitem') return
    const rows = Array.from(rootRef.current?.querySelectorAll<HTMLElement>('[role="treeitem"]') ?? [])
    const index = rows.indexOf(row)
    const entry = entries.get(row.dataset.treeNode ?? '')
    if (index < 0 || !entry) return
    const { node, state } = entry
    const level = Number(row.getAttribute('aria-level'))
    const toggle = onToggle ?? onNodeClick
    const focus = (target: HTMLElement | undefined) => target?.focus()

    switch (e.key) {
      case 'ArrowDown':
        focus(rows[index + 1])
        break
      case 'ArrowUp':
        focus(rows[index - 1])
        break
      case 'Home':
        focus(rows[0])
        break
      case 'End':
        focus(rows[rows.length - 1])
        break
      case 'ArrowRight':
        if (state.isBranch && !state.isExpanded) toggle?.(node, state)
        else if (state.isBranch && Number(rows[index + 1]?.getAttribute('aria-level')) > level) focus(rows[index + 1])
        break
      case 'ArrowLeft':
        if (state.isBranch && state.isExpanded) toggle?.(node, state)
        else focus(rows.slice(0, index).findLast((r) => Number(r.getAttribute('aria-level')) < level))
        break
      case 'Enter':
      case ' ':
        onNodeClick?.(node, state)
        break
      default:
        return
    }
    e.preventDefault()
  }

  return (
    <Box
      ref={rootRef}
      role="tree"
      aria-label={props['aria-label']}
      data-component="Tree"
      className={cn(s.root(auto), className)}
      onKeyDown={handleKeyDown}
      onFocus={(e) => {
        const id = (e.target as HTMLElement).dataset.treeNode
        if (id) setFocusedId(id)
      }}
    >
      <TreeLevel
        {...props}
        nodes={nodes}
        depth={0}
        tabStop={tabStop}
        auto={auto}
        iconSize={auto && compact ? STEP_UP[iconSize] : iconSize}
        flushLeaves={props.flushLeaves ?? false}
      />
    </Box>
  )
}

type LevelProps<TNode> = TreeProps<TNode> & {
  depth: number
  tabStop: string | undefined
  auto: boolean
  iconSize: TreeIconSize
  flushLeaves: boolean
}

function TreeLevel<TNode>(props: LevelProps<TNode>) {
  const { nodes, getId, getLabel, getChildren, isBranch, isExpanded, isSelected, isGroupHeader, getIcon } = props
  const { onNodeClick, renderLabel, renderAfterChildren, wrapRow, rowClassName, rowStyle } = props
  const { depth, tabStop, auto, iconSize, flushLeaves, indentBase = 8, indentStep = 12 } = props
  const items = nodes.filter((node) => !isGroupHeader?.(node))

  return nodes.map((node) => {
    const id = getId(node)
    const children = getChildren?.(node)
    const groupHeader = isGroupHeader?.(node) ?? false
    const branch = groupHeader || (isBranch?.(node) ?? Boolean(children?.length))
    const expanded = groupHeader || (branch && Boolean(isExpanded?.(node)))
    const selected = Boolean(isSelected?.(node))
    const state: TreeNodeState = { depth, isExpanded: expanded, isSelected: selected, isBranch: branch }
    const paddingLeft = `${indentBase + depth * indentStep}px`
    const childLevel = (groupLabelId?: string): ReactNode =>
      branch &&
      expanded &&
      children &&
      children.length > 0 && (
        <Box role="group" aria-labelledby={groupLabelId} className={s.group(auto)}>
          <TreeLevel
            {...props}
            nodes={children}
            depth={groupHeader ? depth : depth + 1}
            flushLeaves={groupHeader ? flushLeaves : false}
          />
        </Box>
      )

    if (groupHeader) {
      const labelId = `tree-group-${id}`
      return (
        <Box key={id}>
          <Box id={labelId} className={s.groupHeader} style={{ paddingLeft, ...rowStyle?.(node, state) }}>
            {renderLabel?.(node, state) ?? (
              <Text
                role="caption"
                weight="semibold"
                color="subtle"
                className={cn(s.label, rowClassName?.(node, state))}
              >
                {getLabel(node)}
              </Text>
            )}
          </Box>
          {childLevel(labelId)}
          {renderAfterChildren?.(node, state)}
        </Box>
      )
    }

    const icon = getIcon?.(node, state)
    const row = (
      <Box
        // The node's id on the row, so a caller can find it in the DOM — scrolling the selected
        // file into view, for one. Not a test selector: e2e picks rows by role.
        data-tree-node={id}
        {...tourAnchor.tree(id)}
        role="treeitem"
        aria-level={depth + 1}
        aria-setsize={items.length}
        aria-posinset={items.indexOf(node) + 1}
        aria-selected={selected}
        aria-expanded={branch ? expanded : undefined}
        tabIndex={id === tabStop ? 0 : -1}
        className={cn(s.row(selected, auto), rowClassName?.(node, state))}
        style={{ paddingLeft, ...rowStyle?.(node, state) }}
        onClick={() => onNodeClick?.(node, state)}
      >
        {branch ? (
          <Icon icon={KeyboardArrowDown} size="md" className={s.chevron(expanded)} />
        ) : (
          !flushLeaves && <span className={s.chevronPlaceholder} />
        )}
        {icon &&
          (icon.rawSvg ? (
            <span
              className={cn(s.rawIcon, icon.className)}
              style={{ width: ICON_PX[iconSize], height: ICON_PX[iconSize] }}
              dangerouslySetInnerHTML={{ __html: icon.rawSvg }}
            />
          ) : (
            icon.icon && <Icon icon={icon.icon} size={iconSize} className={cn(s.icon, icon.className)} />
          ))}
        {renderLabel?.(node, state) ?? <Text className={s.label}>{getLabel(node)}</Text>}
      </Box>
    )

    return (
      <Box key={id}>
        {wrapRow ? wrapRow(node, row, state) : row}
        {childLevel()}
        {renderAfterChildren?.(node, state)}
      </Box>
    )
  })
}
