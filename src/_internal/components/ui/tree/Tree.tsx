import { cn, useLayoutClass, useWindowedRows, WINDOW_THRESHOLD } from '@internal/lib'
import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { Icon } from '../Icon'
import { KeyboardArrowDown } from '../icons'
import { Box } from '../layout/Box'
import { Text } from '../typography/Text'
import { sanitizeSvg } from './sanitize-svg'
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
      'group flex items-center gap-2 w-full text-start py-1 pe-2 rounded-md cursor-pointer select-none',
      'pointer-coarse:min-h-11 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
      'transition-colors duration-fast',
      auto && 'max-md:py-2.5',
      selected ? 'bg-primary-subtle text-primary-subtle-foreground' : 'text-foreground hover:bg-muted'
    ),
  chevron: (expanded: boolean) =>
    cn('shrink-0 -mx-0.5 text-muted-foreground motion-safe:transition-transform', !expanded && '-rotate-90'),
  chevronPlaceholder: 'w-4 shrink-0',
  icon: 'shrink-0',
  rawIcon: 'shrink-0 inline-flex [&>svg]:w-full [&>svg]:h-full',
  label: 'truncate flex-1',
  groupHeader: 'flex items-center gap-2 pt-4 pb-1 pe-2 uppercase tracking-widest select-none truncate first:pt-1',
  // A heading in a windowed tree is one row tall, so every row keeps the same height.
  flatGroupHeader: 'flex items-end gap-2 pb-1 pe-2 uppercase tracking-widest select-none truncate overflow-hidden',
}

type Entry<TNode> = { node: TNode; state: TreeNodeState }

/** One line of the tree, in display order — a row, or a group heading (windowed trees only). */
type FlatLine<TNode> =
  | { kind: 'row'; id: string; node: TNode; state: TreeNodeState; setsize: number; posinset: number }
  | { kind: 'header'; id: string; node: TNode; state: TreeNodeState }

/**
 * A hierarchy of rows — files, schema objects, nested categories. Controlled: the caller owns
 * which branches are open and which row is selected; the tree draws them, follows the
 * WAI-ARIA tree pattern (one tab stop, arrow keys) and grows its rows into a phone list below
 * `md`.
 */
export function Tree<TNode>(props: TreeProps<TNode>) {
  const { nodes, getId, getChildren, isBranch, isExpanded, isSelected, isGroupHeader } = props
  const { onNodeClick, onToggle, className, density = 'auto', iconSize = 'md' } = props
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const compact = useLayoutClass().widthClass === 'compact'
  const auto = density === 'auto'

  // Every visible line in order: the rows (focusable) and the group headings.
  const entries = new Map<string, Entry<TNode>>()
  const lines: FlatLine<TNode>[] = []
  const walk = (level: TNode[], depth: number) => {
    const items = level.filter((node) => !isGroupHeader?.(node))
    for (const node of level) {
      const children = getChildren?.(node)
      if (isGroupHeader?.(node)) {
        const state = { depth, isExpanded: true, isSelected: false, isBranch: true }
        lines.push({ kind: 'header', id: getId(node), node, state })
        if (children) walk(children, depth)
        continue
      }
      const branch = isBranch?.(node) ?? Boolean(children?.length)
      const expanded = branch && Boolean(isExpanded?.(node))
      const selected = Boolean(isSelected?.(node))
      const id = getId(node)
      const state = { depth, isExpanded: expanded, isSelected: selected, isBranch: branch }
      entries.set(id, { node, state })
      lines.push({ kind: 'row', id, node, state, setsize: items.length, posinset: items.indexOf(node) + 1 })
      if (expanded && children) walk(children, depth + 1)
    }
  }
  walk(nodes, 0)

  // RFC 0151 §4.2 — past a few hundred lines only the ones near the viewport are drawn.
  const windowed = lines.length > WINDOW_THRESHOLD
  const {
    listRef: rootRef,
    start,
    end,
    padTop,
    padBottom,
    rowHeight,
    gap,
    scrollToIndex,
  } = useWindowedRows<HTMLDivElement>({ count: lines.length, enabled: windowed })

  const ids = [...entries.keys()]
  const tabStop =
    (focusedId && entries.has(focusedId) ? focusedId : null) ??
    ids.find((id) => entries.get(id)!.state.isSelected) ??
    ids[0]

  /** Focus a row by id — drawn first when it is outside the window. */
  const focusRow = (id: string | undefined) => {
    if (id === undefined) return
    if (windowed) scrollToIndex(lines.findIndex((line) => line.id === id && line.kind === 'row'))
    rootRef.current?.querySelector<HTMLElement>(`[role="treeitem"][data-tree-node="${CSS.escape(id)}"]`)?.focus()
  }

  // The keys work on the logical rows, not the DOM, so a row outside the window is reachable.
  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const row = e.target as HTMLElement
    // Only keys pressed on a row itself — an input inside one (a rename) keeps its own keys.
    if (row.getAttribute('role') !== 'treeitem') return
    const id = row.dataset.treeNode ?? ''
    const index = ids.indexOf(id)
    const entry = entries.get(id)
    if (index < 0 || !entry) return
    const { node, state } = entry
    const toggle = onToggle ?? onNodeClick
    const depthOf = (i: number) => entries.get(ids[i])?.state.depth ?? -1

    switch (e.key) {
      case 'ArrowDown':
        focusRow(ids[index + 1])
        break
      case 'ArrowUp':
        focusRow(ids[index - 1])
        break
      case 'Home':
        focusRow(ids[0])
        break
      case 'End':
        focusRow(ids[ids.length - 1])
        break
      case 'ArrowRight':
        if (state.isBranch && !state.isExpanded) toggle?.(node, state)
        else if (state.isBranch && depthOf(index + 1) > state.depth) focusRow(ids[index + 1])
        break
      case 'ArrowLeft':
        if (state.isBranch && state.isExpanded) toggle?.(node, state)
        else focusRow(ids.slice(0, index).findLast((_, i) => depthOf(i) < state.depth))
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

  const levelProps = {
    ...props,
    tabStop,
    auto,
    iconSize: auto && compact ? STEP_UP[iconSize] : iconSize,
    flushLeaves: props.flushLeaves ?? false,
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
        const focused = (e.target as HTMLElement).dataset.treeNode
        if (focused) setFocusedId(focused)
      }}
    >
      {windowed ? (
        <>
          <div aria-hidden style={{ height: padTop }} className="shrink-0" />
          {lines.slice(start, end).map((line) => (
            <FlatLineView
              key={`${line.kind}:${line.id}`}
              {...levelProps}
              line={line}
              headerHeight={Math.max(0, rowHeight - gap)}
            />
          ))}
          <div aria-hidden style={{ height: padBottom }} className="shrink-0" />
        </>
      ) : (
        <TreeLevel {...levelProps} nodes={nodes} depth={0} />
      )}
    </Box>
  )
}

type RowViewProps<TNode> = TreeProps<TNode> & {
  tabStop: string | undefined
  auto: boolean
  iconSize: TreeIconSize
  flushLeaves: boolean
}

/** A line of a windowed tree: no nesting, so `aria-level` / `aria-setsize` / `aria-posinset` carry the shape. */
function FlatLineView<TNode>(props: RowViewProps<TNode> & { line: FlatLine<TNode>; headerHeight: number }) {
  const { line, headerHeight, getLabel, renderLabel, rowStyle, indentBase = 8, indentStep = 12 } = props
  const paddingLeft = `${indentBase + line.state.depth * indentStep}px`
  if (line.kind === 'header') {
    return (
      <Box
        className={s.flatGroupHeader}
        style={{ paddingLeft, height: headerHeight, ...rowStyle?.(line.node, line.state) }}
        role="presentation"
      >
        {renderLabel?.(line.node, line.state) ?? (
          <Text role="caption" weight="semibold" color="subtle" className={s.label}>
            {getLabel(line.node)}
          </Text>
        )}
      </Box>
    )
  }
  return (
    <TreeRow
      {...props}
      node={line.node}
      id={line.id}
      state={line.state}
      setsize={line.setsize}
      posinset={line.posinset}
      flushLeaves={false}
      windowRow
    />
  )
}

/** One row — shared by the nested and the windowed tree. */
function TreeRow<TNode>(
  props: RowViewProps<TNode> & {
    node: TNode
    id: string
    state: TreeNodeState
    setsize: number
    posinset: number
    windowRow?: boolean
  }
) {
  const { node, id, state, setsize, posinset, windowRow, tabStop, auto, iconSize, flushLeaves } = props
  const { getLabel, getIcon, onNodeClick, renderLabel, wrapRow, rowClassName, rowStyle } = props
  const { indentBase = 8, indentStep = 12 } = props
  const { depth, isBranch: branch, isExpanded: expanded, isSelected: selected } = state
  const paddingLeft = `${indentBase + depth * indentStep}px`
  const icon = getIcon?.(node, state)
  const row = (
    <Box
      // The node's id on the row, so a caller can find it in the DOM — scrolling the selected
      // file into view, for one. Not a test selector: e2e picks rows by role.
      data-tree-node={id}
      data-window-row={windowRow || undefined}
      {...tourAnchor.tree(id)}
      role="treeitem"
      aria-level={depth + 1}
      aria-setsize={setsize}
      aria-posinset={posinset}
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
            dangerouslySetInnerHTML={{ __html: sanitizeSvg(icon.rawSvg) }}
          />
        ) : (
          icon.icon && <Icon icon={icon.icon} size={iconSize} className={cn(s.icon, icon.className)} />
        ))}
      {renderLabel?.(node, state) ?? <Text className={s.label}>{getLabel(node)}</Text>}
    </Box>
  )
  return <>{wrapRow ? wrapRow(node, row, state) : row}</>
}

type LevelProps<TNode> = RowViewProps<TNode> & { depth: number }

function TreeLevel<TNode>(props: LevelProps<TNode>) {
  const { nodes, getId, getLabel, getChildren, isBranch, isExpanded, isSelected, isGroupHeader } = props
  const { renderLabel, renderAfterChildren, rowClassName, rowStyle } = props
  const { depth, auto, flushLeaves, indentBase = 8, indentStep = 12 } = props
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

    return (
      <Box key={id}>
        <TreeRow
          {...props}
          node={node}
          id={id}
          state={state}
          setsize={items.length}
          posinset={items.indexOf(node) + 1}
        />
        {childLevel()}
        {renderAfterChildren?.(node, state)}
      </Box>
    )
  })
}
