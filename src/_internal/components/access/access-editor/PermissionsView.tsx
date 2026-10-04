import { Card, Flex, Heading } from '@internal/ui'
import { LockBadge } from './LockBadge'
import { PermissionsChecklist } from './PermissionsChecklist'
import { isLocked, type ViewProps } from './types'

/** Level 3 — per role, a checklist of the app's permissions. */
export function PermissionsView({ catalog, roles, mode, disabled, updateRole }: ViewProps) {
  return (
    <Flex direction="column" gap="3">
      {roles
        .filter((role) => role.key !== 'admin')
        .map((role) => (
          <Card key={role.key} size="2">
            <Flex direction="column" gap="2">
              <Flex align="center" gap="2" wrap="wrap">
                <Heading as="h3" role="subheading">
                  {role.name}
                </Heading>
                <LockBadge role={role} mode={mode} />
              </Flex>
              <PermissionsChecklist
                catalog={catalog}
                label={role.name}
                statements={role.statements}
                disabled={disabled || isLocked(role, mode)}
                onChange={(statements) => updateRole(role.key, { statements })}
              />
            </Flex>
          </Card>
        ))}
    </Flex>
  )
}
