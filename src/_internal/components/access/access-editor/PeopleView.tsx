import { Button, Card, Flex, Heading, IconButton, InputText, Select, Text, type SelectItem } from '@internal/ui'
import { Add, Remove } from '@internal/ui/icons'
import type { AccessCatalog, EditorAccountStatements, EditorStatement } from '@internal/lib/access/types'
import { useState } from 'react'

type Props = {
  catalog: AccessCatalog
  people: EditorAccountStatements[]
  onChange(people: EditorAccountStatements[]): void
  disabled?: boolean
}

const EFFECTS: SelectItem[] = [
  { value: 'allow', label: 'Allow' },
  { value: 'deny', label: 'Deny' },
]

/** Level 5's People tab — exceptions on a single account: "Sam: deny delete on invoice". */
export function PeopleView({ catalog, people, onChange, disabled }: Props) {
  const [draft, setDraft] = useState<Record<string, EditorStatement>>({})
  const actionItems: SelectItem[] = [
    { value: '*', label: 'any action' },
    ...catalog.actions.map((a) => ({ value: a.key, label: a.label })),
  ]

  if (people.length === 0) {
    return (
      <Text color="muted">No people to show. Exceptions for one person appear here once the app lists its people.</Text>
    )
  }

  const update = (accountId: string, statements: EditorStatement[]) =>
    onChange(people.map((p) => (p.accountId === accountId ? { ...p, statements } : p)))

  return (
    <Flex direction="column" gap="3">
      {people.map((person) => {
        const next = draft[person.accountId] ?? { effect: 'deny', action: catalog.actions[0]?.key, resource: '' }
        const setNext = (patch: Partial<EditorStatement>) =>
          setDraft((d) => ({ ...d, [person.accountId]: { ...next, ...patch } }))
        return (
          <Card key={person.accountId} size="2">
            <Flex direction="column" gap="2">
              <Heading as="h3" role="subheading">
                {person.label}
              </Heading>
              {person.statements.length === 0 && (
                <Text role="caption" color="muted">
                  No exceptions — their roles decide.
                </Text>
              )}
              {person.statements.map((statement) => (
                <Flex
                  key={`${statement.effect}-${statement.action}-${statement.resource}-${statement.permission}`}
                  align="center"
                  gap="2"
                >
                  <Text>
                    {statement.effect === 'deny' ? 'Deny' : 'Allow'}{' '}
                    {statement.permission ?? `${statement.action} on ${statement.resource}`}
                  </Text>
                  <IconButton
                    icon={Remove}
                    aria-label={`Remove exception for ${person.label}`}
                    disabled={disabled}
                    onClick={() =>
                      update(
                        person.accountId,
                        person.statements.filter((s) => s !== statement)
                      )
                    }
                  />
                </Flex>
              ))}
              <Flex align="center" gap="2" wrap="wrap">
                <Select
                  aria-label={`Allow or deny for ${person.label}`}
                  size="sm"
                  items={EFFECTS}
                  value={next.effect}
                  onValueChange={(v) => v && setNext({ effect: v as 'allow' | 'deny' })}
                  disabled={disabled}
                />
                <Select
                  aria-label={`Action for ${person.label}`}
                  size="sm"
                  items={actionItems}
                  value={next.action}
                  onValueChange={(v) => v && setNext({ action: v })}
                  disabled={disabled}
                />
                <InputText
                  aria-label={`Resource for ${person.label}`}
                  size="sm"
                  placeholder="Resource, e.g. invoice or invoice/42"
                  value={next.resource ?? ''}
                  onValueChange={(v) => setNext({ resource: v })}
                  disabled={disabled}
                />
                <Button
                  size="sm"
                  variant="outline"
                  startIcon={Add}
                  disabled={disabled || !next.resource?.trim() || !next.action}
                  onClick={() => {
                    update(person.accountId, [
                      ...person.statements,
                      { effect: next.effect, action: next.action, resource: next.resource!.trim() },
                    ])
                    setDraft((d) => ({
                      ...d,
                      [person.accountId]: { effect: 'deny', action: next.action, resource: '' },
                    }))
                  }}
                >
                  Add exception
                </Button>
              </Flex>
            </Flex>
          </Card>
        )
      })}
    </Flex>
  )
}
