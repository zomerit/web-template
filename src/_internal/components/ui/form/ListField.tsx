import type { DragEndEvent } from '@dnd-kit/core'
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { cn, kitMessages, useLayoutClass } from '@internal/lib'
import { useState, type ReactNode } from 'react'
import { Button } from '../Button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../DropdownMenu'
import { Icon } from '../Icon'
import { IconButton } from '../IconButton'
import { Add, Close, DragIndicator, MoreHoriz } from '../icons'
import { FieldInput } from './FieldInput'
import type { Field, FieldSize } from './types'

type Row = Record<string, unknown>

const s = {
  root: 'flex flex-col gap-2',
  // Rows from `md`: the row fields side by side under one header line.
  header: 'grid items-end gap-2 px-1 text-xs font-medium text-muted-foreground',
  row: (dragging: boolean) =>
    cn('grid items-start gap-2 rounded-lg', dragging && 'relative z-raised bg-surface-raised shadow-overlay'),
  // Cards below `md`: each row its own card, its fields stacked.
  card: (dragging: boolean) =>
    cn(
      'flex flex-col gap-3 rounded-lg border border-border bg-surface p-3',
      dragging && 'relative z-raised shadow-overlay'
    ),
  cardHeader: 'flex items-center justify-between gap-2',
  cardTitle: 'text-sm font-medium text-foreground',
  cardField: 'flex flex-col gap-1',
  cardLabel: 'text-xs font-medium text-muted-foreground',
  handle:
    'flex h-9 w-6 items-center justify-center rounded text-muted-foreground cursor-grab touch-none outline-none focus-visible:ring-2 focus-visible:ring-ring',
  tools: 'flex items-center gap-0.5',
  cellError: 'text-xs text-destructive',
  srOnly: 'sr-only',
}

type ListFieldProps<T> = {
  field: Field<T>
  value: unknown
  onChange: (rows: Row[]) => void
  onBlur: () => void
  disabled: boolean
  size: FieldSize
  id: string
  describedBy?: string
  /** Cell errors, `"<row index>.<field key>"` → message, shown once the field's error shows. */
  cellErrors: Record<string, string>
}

let rowCount = 0
const newRowId = () => `row-${++rowCount}`

function emptyRow<T>(field: Field<T>): Row {
  if (field.newRow) return field.newRow()
  const row: Row = {}
  for (const sub of field.fields ?? []) {
    row[sub.key] = sub.type === 'boolean' ? false : sub.type === 'multi-select' ? [] : null
  }
  return row
}

/**
 * A `list` field (RFC 0151 §4.4): a repeating group of `field.fields` — invoice lines, phone
 * numbers, opening hours. Rows side by side from `md`, cards below it. Rows are added and removed
 * here, and reordered by drag (a handle, with the keyboard too) or by a **Move** menu, as `Board`
 * does — so a phone never depends on a drag.
 */
export function ListField<T>({
  field,
  value,
  onChange,
  onBlur,
  disabled,
  size,
  id,
  describedBy,
  cellErrors,
}: ListFieldProps<T>) {
  const rows = Array.isArray(value) ? (value as Row[]) : []
  const subFields = (field.fields ?? []).filter((sub) => sub.type !== 'list')
  const compact = useLayoutClass().widthClass === 'compact'
  const m = kitMessages().form

  // Rows have no ids of their own; these follow them through adds, removes and moves.
  const [ids, setIds] = useState<string[]>(() => rows.map(newRowId))
  if (ids.length !== rows.length) {
    setIds(ids.length < rows.length ? [...ids, ...rows.slice(ids.length).map(newRowId)] : ids.slice(0, rows.length))
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const commit = (nextRows: Row[], nextIds: string[]) => {
    setIds(nextIds)
    onChange(nextRows)
    onBlur()
  }
  const move = (from: number, to: number) => {
    if (to < 0 || to >= rows.length || from === to) return
    commit(arrayMove(rows, from, to), arrayMove(ids, from, to))
  }
  const add = () => commit([...rows, emptyRow(field)], [...ids, newRowId()])
  const remove = (index: number) =>
    commit(
      rows.filter((_, i) => i !== index),
      ids.filter((_, i) => i !== index)
    )
  const setCell = (index: number, key: string, cell: unknown) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, [key]: cell } : row)))

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    move(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)))
  }

  const canAdd = !disabled && (field.max === undefined || rows.length < field.max)
  const canRemove = !disabled && rows.length > (field.min ?? 0)
  const columns = `1.5rem repeat(${subFields.length}, minmax(0, 1fr)) auto`

  return (
    <div className={s.root} id={id} aria-describedby={describedBy} role="group" aria-label={field.label}>
      {!compact && rows.length > 0 && (
        <div className={s.header} style={{ gridTemplateColumns: columns }} aria-hidden>
          <span />
          {subFields.map((sub) => (
            <span key={sub.key}>{sub.label}</span>
          ))}
          <span />
        </div>
      )}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {rows.map((row, index) => (
            <SortableRow key={ids[index] ?? index} id={ids[index] ?? String(index)} disabled={disabled}>
              {({ dragging, handle }) => {
                const tools = (
                  <div className={s.tools}>
                    <RowMenu index={index} count={rows.length} disabled={disabled} onMove={(to) => move(index, to)} />
                    {canRemove && (
                      <IconButton
                        icon={Close}
                        size="sm"
                        variant="ghost"
                        aria-label={m.removeRow(index + 1)}
                        onClick={() => remove(index)}
                      />
                    )}
                  </div>
                )
                const cell = (sub: Field<Row>) => {
                  const cellId = `${id}-${index}-${sub.key}`
                  const error = cellErrors[`${index}.${sub.key}`]
                  const subDisabled =
                    disabled || (typeof sub.disabled === 'function' ? sub.disabled(row) : Boolean(sub.disabled))
                  return (
                    <>
                      <FieldInput
                        field={sub}
                        draft={row}
                        value={row[sub.key]}
                        invalid={Boolean(error)}
                        disabled={subDisabled || Boolean(sub.readOnly)}
                        size={size}
                        id={cellId}
                        describedBy={error ? `${cellId}-error` : undefined}
                        onChange={(v) => setCell(index, sub.key, v)}
                        onBlur={onBlur}
                      />
                      {error && (
                        <span id={`${cellId}-error`} className={s.cellError}>
                          {error}
                        </span>
                      )}
                    </>
                  )
                }
                if (compact) {
                  return (
                    <div className={s.card(dragging)} data-part="list-card" role="group" aria-label={m.row(index + 1)}>
                      <div className={s.cardHeader}>
                        <span className={s.cardTitle}>{m.row(index + 1)}</span>
                        {tools}
                      </div>
                      {subFields.map((sub) => (
                        <div key={sub.key} className={s.cardField}>
                          <label className={s.cardLabel} htmlFor={`${id}-${index}-${sub.key}`}>
                            {sub.label}
                          </label>
                          {cell(sub)}
                        </div>
                      ))}
                    </div>
                  )
                }
                return (
                  <div
                    className={s.row(dragging)}
                    style={{ gridTemplateColumns: columns }}
                    data-part="list-row"
                    role="group"
                    aria-label={m.row(index + 1)}
                  >
                    {handle}
                    {subFields.map((sub) => (
                      <div key={sub.key} className="flex min-w-0 flex-col gap-1">
                        {/* The header line is for the eye; each cell is named for a screen reader. */}
                        <label className={s.srOnly} htmlFor={`${id}-${index}-${sub.key}`}>
                          {`${sub.label}, ${m.row(index + 1)}`}
                        </label>
                        {cell(sub)}
                      </div>
                    ))}
                    {tools}
                  </div>
                )
              }}
            </SortableRow>
          ))}
        </SortableContext>
      </DndContext>
      {canAdd && (
        <div>
          <Button type="button" variant="outline" size="sm" startIcon={Add} onClick={add}>
            {field.addLabel ?? m.addRow}
          </Button>
        </div>
      )}
    </div>
  )
}

function SortableRow({
  id,
  disabled,
  children,
}: {
  id: string
  disabled: boolean
  children: (parts: { dragging: boolean; handle: ReactNode }) => ReactNode
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled })
  const handle = (
    <button
      type="button"
      className={s.handle}
      aria-label={kitMessages().form.dragRow}
      disabled={disabled}
      {...attributes}
      {...listeners}
    >
      <Icon icon={DragIndicator} size="sm" />
    </button>
  )
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }}>
      {children({ dragging: isDragging, handle })}
    </div>
  )
}

/** Move a row without dragging — the way on a phone, and a second way everywhere. */
function RowMenu({
  index,
  count,
  disabled,
  onMove,
}: {
  index: number
  count: number
  disabled: boolean
  onMove: (to: number) => void
}) {
  const m = kitMessages().form
  if (count < 2) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton icon={MoreHoriz} size="sm" variant="ghost" aria-label={m.moveRow(index + 1)} disabled={disabled} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem disabled={index === 0} onSelect={() => onMove(0)}>
          {m.moveToTop}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={index === 0} onSelect={() => onMove(index - 1)}>
          {m.moveUp}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={index === count - 1} onSelect={() => onMove(index + 1)}>
          {m.moveDown}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={index === count - 1} onSelect={() => onMove(count - 1)}>
          {m.moveToBottom}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
