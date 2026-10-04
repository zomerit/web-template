import { Badge, Button, Card, Flex, Heading, IconButton, InputText, Select, Text, type SelectItem } from '@internal/ui'
import { Add, Delete } from '@internal/ui/icons'
import { roleKey, presetStatements, type Preset } from '@internal/lib/access/editor-model'
import type { EditorRole } from '@internal/lib/access/types'
import { useState } from 'react'
import { LockBadge } from './LockBadge'
import { isLocked, type ViewProps } from './types'

const PRESETS: SelectItem[] = [
  { value: 'viewer', label: 'Viewer — can view everything' },
  { value: 'editor', label: 'Editor — can edit everything' },
  { value: 'admin', label: 'Admin — can do everything' },
  { value: 'blank', label: 'Blank — starts with nothing' },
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
                  {role.memberCount !== undefined && <Badge>{role.memberCount} people</Badge>}
                </Flex>
                {!locked && !['admin', 'user'].includes(role.key) && (
                  <IconButton
                    icon={Delete}
                    aria-label={`Delete ${role.name}`}
                    disabled={disabled}
                    onClick={() => removeRole(role.key)}
                  />
                )}
              </Flex>
              {!locked && (
                <InputText
                  aria-label={`${role.name} name`}
                  value={role.name}
                  disabled={disabled}
                  onValueChange={(next) => updateRole(role.key, { name: next })}
                />
              )}
              {role.key !== 'admin' && (
                <Flex direction="column" gap="1">
                  <Text role="caption" color="muted">
                    Includes
                  </Text>
                  <Select
                    multiple
                    aria-label={`${role.name} includes`}
                    placeholder="Nothing else"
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
            Add a role
          </Heading>
          <InputText
            aria-label="New role name"
            placeholder="Name, e.g. Finance"
            value={name}
            onValueChange={setName}
            disabled={disabled}
          />
          <Select
            aria-label="Start from"
            items={PRESETS}
            value={preset}
            onValueChange={(value) => value && setPreset(value as Preset)}
            disabled={disabled}
          />
          <Flex>
            <Button startIcon={Add} onClick={add} disabled={disabled || !name.trim()}>
              Add role
            </Button>
          </Flex>
        </Flex>
      </Card>
    </Flex>
  )
}
