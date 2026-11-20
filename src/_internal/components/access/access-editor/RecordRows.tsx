import { kitMessages } from '@internal/lib'
import { Button, Flex, IconButton, InputText, Select, Text, type SelectItem } from '@internal/ui'
import { Add, Remove } from '@internal/ui/icons'
import { recordId, recordStatements } from '@internal/lib/access/editor-model'
import type { AccessResource, EditorStatement } from '@internal/lib/access/types'
import { useState } from 'react'

type Props = {
  resource: AccessResource
  statements: EditorStatement[]
  onChange(statements: EditorStatement[]): void
  allowDeny: boolean
  disabled?: boolean
}

/** "Specific records" for a resource with `records: true`: only report 42 and 57. */
export function RecordRows({ resource, statements, onChange, allowDeny, disabled }: Props) {
  const [id, setId] = useState('')
  const [action, setAction] = useState(resource.actions[0])
  const [effect, setEffect] = useState<'allow' | 'deny'>('allow')
  const rows = recordStatements(statements, resource.key)
  const actionItems: SelectItem[] = resource.actions.map((a) => ({ value: a, label: a }))

  const add = () => {
    const trimmed = id.trim()
    if (!trimmed || trimmed.includes('/')) return
    onChange([...statements, { effect: allowDeny ? effect : 'allow', action, resource: `${resource.key}/${trimmed}` }])
    setId('')
  }

  return (
    <Flex direction="column" gap="2">
      {rows.length === 0 && (
        <Text role="caption" color="muted">
          {kitMessages().access.noSpecific(resource.label)}
        </Text>
      )}
      {rows.map((row) => (
        <Flex key={`${row.effect}-${row.action}-${row.resource}`} align="center" gap="2">
          <Text role="body">
            {kitMessages().access.rule(
              row.effect === 'deny' ? 'deny' : 'allow',
              String(row.action),
              `${resource.key} ${recordId(row)}`
            )}
          </Text>
          <IconButton
            icon={Remove}
            aria-label={kitMessages().access.removeRule(
              kitMessages().access.onResource(String(row.action), `${resource.key} ${recordId(row)}`)
            )}
            disabled={disabled}
            onClick={() => onChange(statements.filter((s) => s !== row))}
          />
        </Flex>
      ))}
      <Flex align="center" gap="2" wrap="wrap">
        {allowDeny && (
          <Select
            aria-label={kitMessages().access.allowOrDeny}
            size="sm"
            items={[
              { value: 'allow', label: kitMessages().access.allow },
              { value: 'deny', label: kitMessages().access.deny },
            ]}
            value={effect}
            onValueChange={(v) => v && setEffect(v as 'allow' | 'deny')}
            disabled={disabled}
          />
        )}
        <Select
          aria-label={kitMessages().access.action}
          size="sm"
          items={actionItems}
          value={action}
          onValueChange={(v) => v && setAction(v)}
          disabled={disabled}
        />
        <InputText
          aria-label={kitMessages().access.recordIdOf(resource.label)}
          size="sm"
          placeholder={kitMessages().access.recordId}
          value={id}
          onValueChange={setId}
          disabled={disabled}
        />
        <Button size="sm" variant="outline" startIcon={Add} onClick={add} disabled={disabled || !id.trim()}>
          {kitMessages().access.add}
        </Button>
      </Flex>
    </Flex>
  )
}
