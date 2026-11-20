import { kitMessages } from '@internal/lib'
import { Button, Callout, Flex, Heading, InputText, Select, Text, type SelectItem } from '@internal/ui'
import type { AccessCatalog, AccessExplanation, EditorAccountStatements } from '@internal/lib/access/types'
import { useState } from 'react'
import type { AccessEditorProps } from './types'

type Props = {
  catalog: AccessCatalog
  people: EditorAccountStatements[]
  check: NonNullable<AccessEditorProps['check']>
}

const describe = (result: AccessExplanation) => {
  const by = result.by
  if (!by) return result.decision ? kitMessages().access.allowed : kitMessages().access.notAllowed
  const rule = kitMessages().access.rule(by.effect === 'deny' ? 'deny' : 'allow', by.action, by.resource, by.via)
  return result.decision ? kitMessages().access.allowedBy(rule) : kitMessages().access.deniedBy(rule)
}

/** Check access (level 5): "Can Sam approve invoice 42?" — and which statement decided it. */
export function CheckAccessPanel({ catalog, people, check }: Props) {
  const [accountId, setAccountId] = useState(people[0]?.accountId ?? '')
  const [action, setAction] = useState(catalog.actions[0]?.key ?? '')
  const [resource, setResource] = useState('')
  const [result, setResult] = useState<AccessExplanation | { error: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const accounts: SelectItem[] = people.map((p) => ({ value: p.accountId, label: p.label }))

  const run = async () => {
    setBusy(true)
    try {
      setResult(await check({ accountId, action, resource: resource.trim() }))
    } catch (error) {
      setResult({ error: error instanceof Error ? error.message : kitMessages().access.checkFailed })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Flex direction="column" gap="2">
      <Heading as="h3" role="subheading">
        {kitMessages().access.checkAccess}
      </Heading>
      <Flex align="center" gap="2" wrap="wrap">
        <Select
          aria-label={kitMessages().access.person}
          size="sm"
          items={accounts}
          value={accountId}
          onValueChange={(v) => v && setAccountId(v)}
        />
        <Select
          aria-label={kitMessages().access.action}
          size="sm"
          items={catalog.actions.map((a) => ({ value: a.key, label: a.label }))}
          value={action}
          onValueChange={(v) => v && setAction(v)}
        />
        <InputText
          aria-label={kitMessages().access.resource}
          size="sm"
          placeholder={kitMessages().access.resourceExample}
          value={resource}
          onValueChange={setResource}
        />
        <Button size="sm" onClick={run} disabled={busy || !accountId || !action || !resource.trim()}>
          {kitMessages().access.check}
        </Button>
      </Flex>
      {result && 'error' in result && <Text color="destructive">{result.error}</Text>}
      {result && !('error' in result) && (
        <Callout.Root color={result.decision ? 'success' : 'warning'} size="1" role="status">
          <Callout.Text>{describe(result)}</Callout.Text>
        </Callout.Root>
      )}
    </Flex>
  )
}
