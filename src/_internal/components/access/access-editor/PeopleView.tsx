import { kitMessages } from '@internal/lib'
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

/** Read at render, so the words follow `setKitMessages`. */
const effects = (): SelectItem[] => [
  { value: 'allow', label: kitMessages().access.allow },
  { value: 'deny', label: kitMessages().access.deny },
]

/** Level 5's People tab — exceptions on a single account: "Sam: deny delete on invoice". */
export function PeopleView({ catalog, people, onChange, disabled }: Props) {
  const [draft, setDraft] = useState<Record<string, EditorStatement>>({})
  const actionItems: SelectItem[] = [
    { value: '*', label: 'any action' },
    ...catalog.actions.map((a) => ({ value: a.key, label: a.label })),
  ]

  if (people.length === 0) {
    return <Text color="muted">{kitMessages().access.noPeople}</Text>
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
                  {kitMessages().access.noExceptions}
                </Text>
              )}
              {person.statements.map((statement) => (
                <Flex
                  key={`${statement.effect}-${statement.action}-${statement.resource}-${statement.permission}`}
                  align="center"
                  gap="2"
                >
                  <Text>
                    {statement.effect === 'deny' ? kitMessages().access.deny : kitMessages().access.allow}{' '}
                    {statement.permission ??
                      kitMessages().access.onResource(String(statement.action), String(statement.resource))}
                  </Text>
                  <IconButton
                    icon={Remove}
                    aria-label={kitMessages().access.removeException(person.label)}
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
                  aria-label={kitMessages().access.allowOrDenyFor(person.label)}
                  size="sm"
                  items={effects()}
                  value={next.effect}
                  onValueChange={(v) => v && setNext({ effect: v as 'allow' | 'deny' })}
                  disabled={disabled}
                />
                <Select
                  aria-label={kitMessages().access.actionFor(person.label)}
                  size="sm"
                  items={actionItems}
                  value={next.action}
                  onValueChange={(v) => v && setNext({ action: v })}
                  disabled={disabled}
                />
                <InputText
                  aria-label={kitMessages().access.resourceFor(person.label)}
                  size="sm"
                  placeholder={kitMessages().access.resourcePlaceholder}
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
                  {kitMessages().access.addException}
                </Button>
              </Flex>
            </Flex>
          </Card>
        )
      })}
    </Flex>
  )
}
