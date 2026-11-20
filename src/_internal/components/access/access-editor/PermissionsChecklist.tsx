import { kitMessages } from '@internal/lib'
import { Checkbox, Flex, Text } from '@internal/ui'
import { hasPermission, setPermission } from '@internal/lib/access/editor-model'
import type { AccessCatalog, EditorStatement } from '@internal/lib/access/types'

type Props = {
  catalog: AccessCatalog
  statements: EditorStatement[]
  onChange(statements: EditorStatement[]): void
  disabled?: boolean
  /** Names the checklist for assistive tech, e.g. the role's name. */
  label: string
}

/** Level 3 — one checkbox per permission the app declares. Unchecked means not allowed. */
export function PermissionsChecklist({ catalog, statements, onChange, disabled, label }: Props) {
  if (catalog.permissions.length === 0) {
    return (
      <Text role="caption" color="muted">
        {kitMessages().access.noAreas}
      </Text>
    )
  }
  return (
    <Flex direction="column" gap="2" role="group" aria-label={kitMessages().access.permissionsOf(label)}>
      {catalog.permissions.map((permission) => (
        <Flex key={permission.key} direction="column" gap="1">
          <Checkbox
            label={permission.label}
            checked={hasPermission(statements, permission.key)}
            disabled={disabled}
            onCheckedChange={(on) => onChange(setPermission(statements, permission.key, on === true))}
          />
          {permission.description && (
            <Text role="caption" color="muted" className="ms-6">
              {permission.description}
            </Text>
          )}
        </Flex>
      ))}
    </Flex>
  )
}
