import { kitMessages } from '@internal/lib'
import { Card, Flex, Heading, Text } from '@internal/ui'
import { LockBadge } from './LockBadge'
import { PermissionsChecklist } from './PermissionsChecklist'
import { isLocked, type ViewProps } from './types'

/** Level 1 — Admin and User, and one question: what can every signed-in user do? */
export function LevelOneView({ catalog, roles, mode, disabled, updateRole }: ViewProps) {
  const admin = roles.find((role) => role.key === 'admin')
  const user = roles.find((role) => role.key === 'user')
  return (
    <Flex direction="column" gap="3">
      {admin && (
        <Card size="2">
          <Flex align="center" gap="2" wrap="wrap">
            <Heading as="h3" role="subheading">
              {admin.name}
            </Heading>
            <LockBadge role={admin} mode={mode} />
          </Flex>
          <Text role="caption" color="muted">
            {kitMessages().access.canDoEverything}
          </Text>
        </Card>
      )}
      {user && (
        <Card size="2">
          <Flex direction="column" gap="2">
            <Flex align="center" gap="2" wrap="wrap">
              <Heading as="h3" role="subheading">
                {user.name}
              </Heading>
              <LockBadge role={user} mode={mode} />
            </Flex>
            <Text role="caption" color="muted">
              {kitMessages().access.everyoneWhoSignsIn}
            </Text>
            <PermissionsChecklist
              catalog={catalog}
              label={user.name}
              statements={user.statements}
              disabled={disabled || isLocked(user, mode)}
              onChange={(statements) => updateRole(user.key, { statements })}
            />
          </Flex>
        </Card>
      )}
    </Flex>
  )
}
