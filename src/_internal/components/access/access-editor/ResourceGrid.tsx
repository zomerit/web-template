import { kitMessages } from '@internal/lib'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Callout,
  Flex,
  Select,
  Table,
  Text,
} from '@internal/ui'
import { cellState, cellView, nextCellState, setCellState, toEvaluatorCatalog } from '@internal/lib/access/editor-model'
import { useState, type KeyboardEvent } from 'react'
import { AccessCell } from './AccessCell'
import { LockBadge } from './LockBadge'
import { RecordRows } from './RecordRows'
import { isLocked, type ViewProps } from './types'

type Props = ViewProps & { allowDeny: boolean }

/** Levels 4–5 — a role's grid: a row per resource, a column per action, a cell to tick (and, at level 5, to deny). */
export function ResourceGrid({ catalog, roles, mode, disabled, updateRole, allowDeny }: Props) {
  const editable = roles.filter((role) => role.key !== 'admin')
  const [selected, setSelected] = useState(editable[0]?.key)
  const [focus, setFocus] = useState({ row: 0, col: 0 })
  const role = editable.find((r) => r.key === selected) ?? editable[0]
  if (!role) return <Text color="muted">{kitMessages().access.noRoles}</Text>
  if (catalog.resources.length === 0) {
    return <Text color="muted">{kitMessages().access.noAreas}</Text>
  }

  const locked = disabled || isLocked(role, mode)
  const evaluator = toEvaluatorCatalog(catalog)
  const actions = catalog.actions
  const resources = catalog.resources.filter(
    (resource) => resource.key !== 'access' || mode === 'app' || resource.actions.length > 0
  )
  const setStatements = (statements: typeof role.statements) => updateRole(role.key, { statements })

  // Arrow keys move between cells; Space/Enter toggle (a button does that itself).
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const delta: Record<string, [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    }
    const move = delta[event.key]
    if (!move) return
    event.preventDefault()
    const row = Math.min(Math.max(focus.row + move[0], 0), resources.length - 1)
    const col = Math.min(Math.max(focus.col + move[1], 0), actions.length - 1)
    setFocus({ row, col })
    event.currentTarget.querySelector<HTMLElement>(`[data-cell="${row}:${col}"]`)?.focus()
  }

  return (
    <Flex direction="column" gap="3">
      <Flex align="center" gap="2" wrap="wrap">
        <Select
          aria-label={kitMessages().access.role}
          items={editable.map((r) => ({ value: r.key, label: r.name }))}
          value={role.key}
          onValueChange={(v) => v && setSelected(v)}
        />
        <LockBadge role={role} mode={mode} />
      </Flex>
      {allowDeny && (
        <Callout.Root color="default" size="1" role="status">
          <Callout.Text>{kitMessages().access.gridHint}</Callout.Text>
        </Callout.Root>
      )}
      <Table.Root size="sm" role="grid" aria-label={kitMessages().access.roleAccess(role.name)} onKeyDown={onKeyDown}>
        <Table.Header>
          <Table.Row>
            <Table.ColumnHeaderCell>{kitMessages().access.resource}</Table.ColumnHeaderCell>
            {actions.map((action) => (
              <Table.ColumnHeaderCell key={action.key}>{action.label}</Table.ColumnHeaderCell>
            ))}
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {resources.map((resource, row) => (
            <Table.Row key={resource.key}>
              <Table.RowHeaderCell>{resource.label}</Table.RowHeaderCell>
              {actions.map((action, col) => {
                if (!resource.actions.includes(action.key)) {
                  return (
                    <Table.Cell key={action.key}>
                      <span aria-hidden className="text-muted-foreground">
                        –
                      </span>
                    </Table.Cell>
                  )
                }
                const view = cellView(role.statements, resource.key, action.key, evaluator)
                return (
                  <Table.Cell key={action.key}>
                    <AccessCell
                      view={view}
                      label={`${action.label} ${resource.label}`}
                      disabled={locked}
                      tabbable={focus.row === row && focus.col === col}
                      row={row}
                      col={col}
                      onFocus={() => setFocus({ row, col })}
                      onActivate={() =>
                        setStatements(
                          setCellState(
                            role.statements,
                            resource.key,
                            action.key,
                            nextCellState(cellState(role.statements, resource.key, action.key), allowDeny)
                          )
                        )
                      }
                    />
                  </Table.Cell>
                )
              })}
            </Table.Row>
          ))}
        </Table.Body>
      </Table.Root>
      {resources.some((resource) => resource.records) && (
        <Accordion type="multiple">
          {resources
            .filter((resource) => resource.records)
            .map((resource) => (
              <AccordionItem key={resource.key} value={resource.key}>
                <AccordionTrigger>{kitMessages().access.specific(resource.label)}</AccordionTrigger>
                <AccordionContent>
                  <RecordRows
                    resource={resource}
                    statements={role.statements}
                    onChange={setStatements}
                    allowDeny={allowDeny}
                    disabled={locked}
                  />
                </AccordionContent>
              </AccordionItem>
            ))}
        </Accordion>
      )}
    </Flex>
  )
}
