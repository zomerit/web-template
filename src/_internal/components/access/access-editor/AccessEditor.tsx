import { kitMessages } from '@internal/lib'
import { Button, Callout, Flex, Panel, PanelSet, Text, Tooltip } from '@internal/ui'
import { LEVEL_LABELS, levelReason, type EditorLevel } from '@internal/lib/access/editor-model'
import type { EditorRole } from '@internal/lib/access/types'
import { useState } from 'react'
import { CheckAccessPanel } from './CheckAccessPanel'
import { LevelOneView } from './LevelOneView'
import { PeopleView } from './PeopleView'
import { PermissionsView } from './PermissionsView'
import { ResourceGrid } from './ResourceGrid'
import { RolesView } from './RolesView'
import type { AccessEditorProps, ViewProps } from './types'

/**
 * Who may do what (RFC 0112 §8) — one editor with five levels of the same model. It opens at the
 * lowest level that can show the current policy; "More options" steps up, "Fewer options" steps
 * back down only when nothing would be hidden. Controlled: it fetches and saves nothing itself —
 * `onChange` hands back the next roles (and people), and the host decides how to persist them.
 *
 * Built-in `admin` is locked. In `mode="app"` declared roles are read-only ("Set by the app's
 * builder"); in `mode="declare"` (the Studio) they are what is being edited.
 */
export function AccessEditor({ catalog, roles, people, mode, onChange, check, disabled }: AccessEditorProps) {
  const needed = levelReason(roles, people)
  const [chosen, setChosen] = useState<EditorLevel>(1)
  const level = Math.max(needed.level, chosen) as EditorLevel

  const emit = (nextRoles: EditorRole[], nextPeople = people) => onChange({ roles: nextRoles, people: nextPeople })
  const view: ViewProps = {
    catalog,
    roles,
    mode,
    disabled,
    updateRole: (key, patch) => emit(roles.map((role) => (role.key === key ? { ...role, ...patch } : role))),
  }

  const steps = (
    <Flex align="center" justify="between" gap="2" wrap="wrap">
      <Text role="label">{LEVEL_LABELS[level]}</Text>
      <Flex align="center" gap="2">
        {level > 1 && (
          <Tooltip content={level === needed.level ? (needed.reason ?? '') : ''}>
            <span>
              <Button
                size="sm"
                variant="ghost"
                disabled={level === needed.level}
                onClick={() => setChosen((level - 1) as EditorLevel)}
              >
                {kitMessages().access.fewerOptions}
              </Button>
            </span>
          </Tooltip>
        )}
        {level < 5 && (
          <Button size="sm" variant="ghost" onClick={() => setChosen((level + 1) as EditorLevel)}>
            {kitMessages().access.moreOptions}
          </Button>
        )}
      </Flex>
    </Flex>
  )

  const grid = <ResourceGrid {...view} allowDeny={level === 5} />

  return (
    <Flex direction="column" gap="3">
      {steps}
      {level > 1 && level === needed.level && needed.reason && (
        <Text role="caption" color="muted">
          {kitMessages().access.staysAtLevel(needed.reason)}
        </Text>
      )}
      {level === 1 && <LevelOneView {...view} />}
      {level === 2 && (
        <RolesView
          {...view}
          addRole={(role) => emit([...roles, role])}
          removeRole={(key) =>
            emit(
              roles
                .filter((role) => role.key !== key)
                .map((role) => ({ ...role, includes: role.includes.filter((k) => k !== key) }))
            )
          }
        />
      )}
      {level === 3 && <PermissionsView {...view} />}
      {level === 4 && grid}
      {level === 5 && (
        <PanelSet view="tabs" aria-label={kitMessages().access.tabs}>
          <Panel id="roles" title={kitMessages().access.roles}>
            {grid}
          </Panel>
          <Panel
            id="people"
            title={kitMessages().access.people}
            badge={people?.filter((p) => p.statements.length > 0).length || undefined}
          >
            <PeopleView
              catalog={catalog}
              people={people ?? []}
              disabled={disabled}
              onChange={(next) => emit(roles, next)}
            />
          </Panel>
        </PanelSet>
      )}
      {level === 5 && check && <CheckAccessPanel catalog={catalog} people={people ?? []} check={check} />}
      {level >= 4 && catalog.resources.length === 0 && (
        <Callout.Root color="default" size="1" role="status">
          <Callout.Text>{kitMessages().access.noAreas}</Callout.Text>
        </Callout.Root>
      )}
    </Flex>
  )
}
