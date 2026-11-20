import {
  closestCorners,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { cn, kitMessages } from '@internal/lib'
import { useRef, useState, type ReactNode } from 'react'
import { Badge } from '../Badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '../DropdownMenu'
import { IconButton } from '../IconButton'
import { MoreHoriz } from '../icons'
import { Flex } from '../layout/Flex'
import { useCompact } from '../panel-set/use-compact'
import { SegmentedControl } from '../segmented-control/SegmentedControl'
import { Text } from '../typography/Text'

export type BoardColumn = { id: string; title: string; limit?: number }
export type BoardMove = { itemId: string; toColumn: string; toIndex: number }

export interface BoardProps<T> {
  /** What the board holds — the accessible name of its region ("Deals by stage"). */
  label: string
  columns: BoardColumn[]
  /** Every item, in display order within each column. */
  items: T[]
  getId: (item: T) => string
  columnOf: (item: T) => string
  /** The item's name, for announcements and the compact "Move to…" menu. */
  getItemName: (item: T) => string
  renderCard: (item: T) => ReactNode
  /** The owner moved an item. Update your list optimistically; persist it in your store. */
  onMove: (move: BoardMove) => void
  className?: string
}

const COMPACT_BELOW = 768

const s = {
  board: 'flex gap-3 overflow-x-auto pb-2',
  column: (over: boolean) =>
    cn('flex w-72 shrink-0 flex-col gap-2 rounded-xl bg-surface-sunken p-2', over && 'ring-2 ring-ring ring-inset'),
  card: (dragging: boolean) =>
    cn(
      'rounded-lg border border-border bg-surface p-3 shadow-raised outline-none focus-visible:ring-2 focus-visible:ring-ring',
      'cursor-grab touch-none active:cursor-grabbing',
      dragging && 'opacity-50'
    ),
  compactCard: 'flex items-start justify-between gap-2 rounded-lg border border-border bg-surface p-3',
}

function SortableCard({ id, children }: { id: string; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={s.card(isDragging)}
      data-part="card"
      {...attributes}
      {...listeners}
    >
      {children}
    </div>
  )
}

function ColumnHeader({ column, count }: { column: BoardColumn; count: number }) {
  const over = column.limit !== undefined && count > column.limit
  return (
    <Flex align="center" justify="between" gap="2" px="1">
      <Text role="label">{column.title}</Text>
      <Badge
        color={over ? 'warning' : 'default'}
        aria-label={over ? kitMessages().board.overLimit(count, column.limit ?? 0) : `${count}`}
      >
        {column.limit !== undefined ? `${count}/${column.limit}` : count}
      </Badge>
    </Flex>
  )
}

function DroppableColumn({ column, ids, children }: { column: BoardColumn; ids: string[]; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: `column:${column.id}` })
  return (
    <section ref={setNodeRef} className={s.column(isOver)} aria-label={column.title} data-part="column">
      <ColumnHeader column={column} count={ids.length} />
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <Flex direction="column" gap="2" className="min-h-12">
          {children}
        </Flex>
      </SortableContext>
    </section>
  )
}

/**
 * Columns of cards that move between columns (RFC 0132 §7): a pipeline, a task board, a ticket
 * queue. Drag with a mouse or a finger, or with the keyboard — focus a card, Space to lift, arrows
 * to move, Space to drop — and every move is announced. Columns show their count, and a limit when
 * set. Below 768px it shows one column at a time and each card gets a **Move to…** menu instead of
 * dragging. The board never reorders anything itself: `onMove` says what the owner did.
 */
export function Board<T>({
  label,
  columns,
  items,
  getId,
  columnOf,
  getItemName,
  renderCard,
  onMove,
  className,
}: BoardProps<T>) {
  const ref = useRef<HTMLDivElement>(null)
  const compact = useCompact(ref, COMPACT_BELOW, false)
  const [shown, setShown] = useState(columns[0]?.id ?? '')
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const byId = new Map(items.map((item) => [getId(item), item]))
  const idsIn = (columnId: string) => items.filter((item) => columnOf(item) === columnId).map(getId)
  const columnTitle = (columnId: string) => columns.find((c) => c.id === columnId)?.title ?? columnId
  const nameOf = (id: string | number) => {
    const item = byId.get(String(id))
    return item ? getItemName(item) : String(id)
  }
  const targetOf = (overId: string): { column: string; index: number } | null => {
    if (overId.startsWith('column:')) {
      const column = overId.slice('column:'.length)
      return { column, index: idsIn(column).length }
    }
    const over = byId.get(overId)
    if (!over) return null
    const column = columnOf(over)
    return { column, index: idsIn(column).indexOf(overId) }
  }

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
    onDragOver: ({ active, over }) => {
      const target = over ? targetOf(String(over.id)) : null
      return target ? `${nameOf(active.id)} is over ${columnTitle(target.column)}.` : undefined
    },
    onDragEnd: ({ active, over }) => {
      const target = over ? targetOf(String(over.id)) : null
      return target
        ? `${nameOf(active.id)} moved to ${columnTitle(target.column)}.`
        : `${nameOf(active.id)} was dropped.`
    },
    onDragCancel: ({ active }) => `Moving ${nameOf(active.id)} was cancelled.`,
  }

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const target = targetOf(String(over.id))
    if (!target) return
    const itemId = String(active.id)
    const from = byId.get(itemId)
    if (from && columnOf(from) === target.column && idsIn(target.column).indexOf(itemId) === target.index) return
    onMove({ itemId, toColumn: target.column, toIndex: target.index })
  }

  const moveMenu = (item: T) => {
    const here = columnOf(item)
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton icon={MoreHoriz} aria-label={kitMessages().board.move(getItemName(item))} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>{kitMessages().board.moveTo}</DropdownMenuLabel>
          {columns
            .filter((c) => c.id !== here)
            .map((c) => (
              <DropdownMenuItem
                key={c.id}
                onSelect={() => onMove({ itemId: getId(item), toColumn: c.id, toIndex: idsIn(c.id).length })}
              >
                {c.title}
              </DropdownMenuItem>
            ))}
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }

  return (
    <div ref={ref} className={className} role="region" aria-label={label} data-component="Board">
      {compact ? (
        <Flex direction="column" gap="3">
          <SegmentedControl
            items={columns.map((c) => ({ value: c.id, label: `${c.title} (${idsIn(c.id).length})` }))}
            value={shown}
            onValueChange={setShown}
          />
          <Flex direction="column" gap="2" role="list" aria-label={columnTitle(shown)}>
            {items
              .filter((item) => columnOf(item) === shown)
              .map((item) => (
                <div key={getId(item)} className={s.compactCard} role="listitem">
                  <div className="min-w-0 flex-1">{renderCard(item)}</div>
                  {moveMenu(item)}
                </div>
              ))}
          </Flex>
        </Flex>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragEnd={onDragEnd}
          accessibility={{ announcements }}
        >
          <div className={s.board}>
            {columns.map((column) => {
              const ids = idsIn(column.id)
              return (
                <DroppableColumn key={column.id} column={column} ids={ids}>
                  {ids.map((id) => (
                    <SortableCard key={id} id={id}>
                      {renderCard(byId.get(id)!)}
                    </SortableCard>
                  ))}
                </DroppableColumn>
              )
            })}
          </div>
        </DndContext>
      )}
    </div>
  )
}
