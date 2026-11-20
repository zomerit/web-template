import { kitMessages } from '@internal/lib'
import { Badge, Button, Card, Flex, Heading, IconButton, InputText, Select, Text, type SelectItem } from '@internal/ui'
import { Add, Delete } from '@internal/ui/icons'
import { roleKey, presetStatements, type Preset } from '@internal/lib/access/editor-model'
import type { EditorRole } from '@internal/lib/access/types'
import { useState } from 'react'
import { LockBadge } from './LockBadge'
import { isLocked, type ViewProps } from './types'

/** Read at render, so the words follow `setKitMessages`. */
const presets = (): SelectItem[] => [
  { value: 'viewer', label: kitMessages().access.presetViewer },
  { value: 'editor', label: kitMessages().access.presetEditor },
  { value: 'admin', label: kitMessages().access.presetAdmin },
  { value: 'blank', label: kitMessages().access.presetBlank },
]

type Props = ViewProps & {
  addRole(role: EditorRole): void
  removeRole(key: string): void
}

/** Level 2 — roles from a preset, and what each one includes. */
export function RolesView({ roles, mode, disabled, updateRole, addRole, removeRole }: Props) {
  const [name, setName] = useState('')
  const [preset, setPreset] = useState<Preset>('viewer')

  const add = () => {
    const trimmed = name.trim()
    if (!trimmed) return
    addRole({
      // In the running app a new role is an app role; the server keys it. In declare mode the key is its slug.
      key:
        mode === 'app'
          ? `new-${roles.length}-${roleKey(trimmed, [])}`
          : roleKey(
              trimmed,
              roles.map((r) => r.key)
            ),
      name: trimmed,
      source: mode === 'app' ? 'app' : 'declared',
      includes: [],
      statements: presetStatements(preset),
    })
    setName('')
  }

  return (
    <Flex direction="column" gap="3">
      {roles.map((role) => {
        const locked = isLocked(role, mode)
        const includable: SelectItem[] = roles
          .filter((other) => other.key !== role.key && other.key !== 'admin')
          .map((other) => ({ value: other.key, label: other.name }))
        return (
          <Card key={role.key} size="2">
            <Flex direction="column" gap="2">
              <Flex align="center" justify="between" gap="2">
                <Flex align="center" gap="2" wrap="wrap">
                  <Heading as="h3" role="subheading">
                    {role.name}
                  </Heading>
                  <LockBadge role={role} mode={mode} />
                  {role.memberCount !== undefined && (
                    <Badge>{kitMessages().access.peopleCount(role.memberCount)}</Badge>
                  )}
                </Flex>
                {!locked && !['admin', 'user'].includes(role.key) && (
                  <IconButton
                    icon={Delete}
                    aria-label={kitMessages().access.deleteRole(role.name)}
                    disabled={disabled}
                    onClick={() => removeRole(role.key)}
                  />
                )}
              </Flex>
              {!locked && (
                <InputText
                  aria-label={kitMessages().access.roleNameOf(role.name)}
                  value={role.name}
                  disabled={disabled}
                  onValueChange={(next) => updateRole(role.key, { name: next })}
                />
              )}
              {role.key !== 'admin' && (
                <Flex direction="column" gap="1">
                  <Text role="caption" color="muted">
                    {kitMessages().access.includes}
                  </Text>
                  <Select
                    multiple
                    aria-label={kitMessages().access.roleIncludes(role.name)}
                    placeholder={kitMessages().access.nothingElse}
                    items={includable}
                    value={role.includes}
                    disabled={disabled || locked}
                    onValueChange={(includes) => updateRole(role.key, { includes })}
                  />
                </Flex>
              )}
            </Flex>
          </Card>
        )
      })}

      <Card size="2" variant="ghost" className="border border-dashed border-border">
        <Flex direction="column" gap="2">
          <Heading as="h3" role="subheading">
            {kitMessages().access.addARole}
          </Heading>
          <InputText
            aria-label={kitMessages().access.newRoleName}
            placeholder={kitMessages().access.newRolePlaceholder}
            value={name}
            onValueChange={setName}
            disabled={disabled}
          />
          <Select
            aria-label={kitMessages().access.startFrom}
            items={presets()}
            value={preset}
            onValueChange={(value) => value && setPreset(value as Preset)}
            disabled={disabled}
          />
          <Flex>
            <Button startIcon={Add} onClick={add} disabled={disabled || !name.trim()}>
              {kitMessages().access.addRole}
            </Button>
          </Flex>
        </Flex>
      </Card>
    </Flex>
  )
}
