import { cn, kitMessages } from '@internal/lib'
import { Icon } from '../Icon'
import { IconButton } from '../IconButton'
import { Checkbox } from '../Checkbox'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../Dialog'
import { type Column } from './types'
import { Button } from '../Button'
import { Select } from '../select/Select'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import type { DragEndEvent, DragStartEvent, DraggableAttributes } from '@dnd-kit/core'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { SyntheticListenerMap } from '@dnd-kit/core/dist/hooks/utilities'
import { DragIndicator, Settings } from '@internal/ui/icons'
const s = {
  content: 'max-w-md',
  body: 'flex flex-col gap-5',
  section: 'flex flex-col gap-2',
  sectionHeader: 'flex items-center justify-between gap-3',
  sectionTitle: 'text-sm font-medium text-foreground',
  sectionHint: 'text-xs text-muted-foreground',
  pageSize: 'w-32',
  list: 'flex flex-col gap-1 max-h-72 overflow-y-auto rounded-lg border border-border p-1',
  row: (dragging: boolean) =>
    cn(
      'flex items-center gap-2 px-2 py-1.5 rounded-md bg-surface hover:bg-muted transition-colors',
      dragging && 'opacity-60'
    ),
  dragHandle:
    'hit-area flex items-center justify-center w-6 h-6 text-muted-foreground hover:text-foreground cursor-grab active:cursor-grabbing',
  label: 'flex-1 text-sm text-foreground truncate',
  overflow: 'flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2',
  footerLabel: 'text-xs text-muted-foreground',
  segmented: 'flex items-center rounded-md border border-border overflow-hidden',
  segment: (active: boolean) =>
    cn(
      'px-2 py-1 text-xs transition-colors',
      active ? 'bg-primary text-primary-foreground' : 'bg-surface text-muted-foreground hover:text-foreground'
    ),
}

export type ColumnSettingsPopoverProps<Row> = {
  columns: Column<Row>[]
  columnOrder: string[]
  visibility: Record<string, boolean>
  overflow: 'wrap' | 'ellipsis'
  paginate: boolean
  pageSizeOptions: number[]
  pageSize: number
  onReorder: (order: string[]) => void
  onVisibleChange: (key: string, visible: boolean) => void
  onOverflowChange: (overflow: 'wrap' | 'ellipsis') => void
  onPageSizeChange: (size: number) => void
}

type SortableColumnRowProps<Row> = {
  column: Column<Row>
  visible: boolean
  onVisibleChange: (visible: boolean) => void
}

function ColumnDragHandle({
  listeners,
  attributes,
}: {
  listeners?: SyntheticListenerMap
  attributes: DraggableAttributes
}) {
  return (
    <Button
      unstyled
      type="button"
      className={s.dragHandle}
      {...listeners}
      {...attributes}
      aria-label={kitMessages().dataTable.dragColumn}
    >
      <Icon icon={DragIndicator} size="md" />
    </Button>
  )
}

function SortableColumnRow<Row>({ column, visible, onVisibleChange }: SortableColumnRowProps<Row>) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: column.key })

  return (
    <div
      ref={setNodeRef}
      style={{ transform: isDragging ? undefined : CSS.Transform.toString(transform), transition }}
      className={s.row(isDragging)}
    >
      <ColumnDragHandle listeners={listeners} attributes={attributes} />
      <Checkbox checked={visible} onCheckedChange={(checked) => onVisibleChange(checked === true)} />
      <span className={s.label}>{column.label}</span>
    </div>
  )
}

function ColumnRowPreview<Row>({ column }: { column: Column<Row> }) {
  return (
    <div className={cn(s.row(false), 'shadow-overlay cursor-grabbing')}>
      <div className={s.dragHandle}>
        <Icon icon={DragIndicator} size="md" />
      </div>
      <span className={s.label}>{column.label}</span>
    </div>
  )
}

export function ColumnSettingsPopover<Row>({
  columns,
  columnOrder,
  visibility,
  overflow,
  paginate,
  pageSizeOptions,
  pageSize,
  onReorder,
  onVisibleChange,
  onOverflowChange,
  onPageSizeChange,
}: ColumnSettingsPopoverProps<Row>) {
  // Keyboard too (WCAG 2.1.1): focus the handle, Space to lift, arrows to move, Space to drop.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )
  const columnByKey = new Map<string, Column<Row>>(columns.map((c) => [c.key, c]))
  const ordered = columnOrder.map((key) => columnByKey.get(key)).filter((c): c is Column<Row> => !!c)
  const [activeId, setActiveId] = useState<string | null>(null)
  const activeColumn = activeId ? columnByKey.get(activeId) : undefined

  function handleDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id))
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveId(null)
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = columnOrder.indexOf(String(active.id))
    const newIndex = columnOrder.indexOf(String(over.id))
    if (oldIndex === -1 || newIndex === -1) return
    onReorder(arrayMove(columnOrder, oldIndex, newIndex))
  }

  function handleDragCancel() {
    setActiveId(null)
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <IconButton icon={Settings} size="sm" aria-label={kitMessages().dataTable.tableSettings} />
      </DialogTrigger>
      <DialogContent className={s.content}>
        <DialogHeader>
          <DialogTitle>{kitMessages().dataTable.tableSettings}</DialogTitle>
          <DialogDescription>{kitMessages().dataTable.tableSettingsHint}</DialogDescription>
        </DialogHeader>

        <div className={s.body}>
          {paginate && (
            <div className={s.section}>
              <div className={s.sectionHeader}>
                <span className={s.sectionTitle}>{kitMessages().dataTable.rowsPerPage}</span>
                <Select
                  className={s.pageSize}
                  size="sm"
                  search={false}
                  items={pageSizeOptions.map((size) => ({ value: String(size), label: String(size) }))}
                  value={String(pageSize)}
                  onValueChange={(v) => v && onPageSizeChange(Number(v))}
                />
              </div>
            </div>
          )}

          <div className={s.section}>
            <div>
              <div className={s.sectionTitle}>{kitMessages().dataTable.columns}</div>
              <div className={s.sectionHint}>{kitMessages().dataTable.columnsHint}</div>
            </div>
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
              onDragCancel={handleDragCancel}
            >
              <SortableContext items={columnOrder} strategy={verticalListSortingStrategy}>
                <div className={s.list}>
                  {ordered.map((column) => (
                    <SortableColumnRow
                      key={column.key}
                      column={column}
                      visible={visibility[column.key] !== false}
                      onVisibleChange={(visible) => onVisibleChange(column.key, visible)}
                    />
                  ))}
                </div>
              </SortableContext>
              {createPortal(
                <DragOverlay>{activeColumn ? <ColumnRowPreview column={activeColumn} /> : null}</DragOverlay>,
                document.body
              )}
            </DndContext>
          </div>

          <div className={s.overflow}>
            <span className={s.footerLabel}>{kitMessages().dataTable.overflow}</span>
            <div className={s.segmented}>
              <Button
                unstyled
                type="button"
                className={s.segment(overflow === 'wrap')}
                onClick={() => onOverflowChange('wrap')}
              >
                {kitMessages().dataTable.wrap}
              </Button>
              <Button
                unstyled
                type="button"
                className={s.segment(overflow === 'ellipsis')}
                onClick={() => onOverflowChange('ellipsis')}
              >
                {kitMessages().dataTable.ellipsis}
              </Button>
            </div>
          </div>
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              {kitMessages().common.done}
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
