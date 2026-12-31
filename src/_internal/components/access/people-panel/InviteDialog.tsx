import { kitMessages } from '@internal/lib'
import {
  Button,
  Callout,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Flex,
  Grid,
  InputText,
  Select,
  Text,
} from '@internal/ui'
import type { EditorRole } from '@internal/lib/access/types'
import { useState } from 'react'
import type { PeopleTransport } from './people-transport'

type Props = {
  open: boolean
  onOpenChange(open: boolean): void
  transport: PeopleTransport
  roles: EditorRole[]
  defaultRole: string
  inviteOnly: boolean
  onInvited(): void
}

const message = (error: unknown) => (error instanceof Error ? error.message : kitMessages().people.inviteFailed)

/** RFC 0124 §5.4 — first and last name, email and role; a refusal (already in, already invited) is shown inline. */
export function InviteDialog({ open, onOpenChange, transport, roles, defaultRole, inviteOnly, onInvited }: Props) {
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [roleKey, setRoleKey] = useState(defaultRole)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    setBusy(true)
    setError(null)
    try {
      const first = firstName.trim()
      const last = lastName.trim()
      await transport.invite({
        email: email.trim(),
        firstName: first || undefined,
        lastName: last || undefined,
        // The full name as well: all a server on an older platform reads (RFC 0156).
        name: [first, last].filter(Boolean).join(' ') || undefined,
        roleKey,
      })
      setFirstName('')
      setLastName('')
      setEmail('')
      setRoleKey(defaultRole)
      onOpenChange(false)
      onInvited()
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {error && (
          <Callout.Root color="warning" size="1" role="alert">
            <Callout.Text>{error}</Callout.Text>
          </Callout.Root>
        )}
        <DialogHeader>
          <DialogTitle>{kitMessages().people.inviteTitle}</DialogTitle>
          <DialogDescription>
            {inviteOnly ? kitMessages().people.inviteOnlyHint : kitMessages().people.inviteHint}
          </DialogDescription>
        </DialogHeader>
        <Flex direction="column" gap="3">
          <Grid columns={{ initial: '1', sm: '2' }} gap="3">
            <InputText
              aria-label={kitMessages().people.firstName}
              placeholder={kitMessages().people.firstNameOptional}
              value={firstName}
              onValueChange={setFirstName}
            />
            <InputText
              aria-label={kitMessages().people.lastName}
              placeholder={kitMessages().people.lastNameOptional}
              value={lastName}
              onValueChange={setLastName}
            />
          </Grid>
          <InputText
            aria-label={kitMessages().people.email}
            type="email"
            placeholder={kitMessages().people.email}
            value={email}
            onValueChange={setEmail}
            disabled={busy}
          />
          <Flex direction="column" gap="1">
            <Text role="caption" color="muted">
              {kitMessages().people.role}
            </Text>
            <Select
              aria-label={kitMessages().people.role}
              items={roles.map((r) => ({ value: r.key, label: r.name }))}
              value={roleKey}
              onValueChange={(v) => v && setRoleKey(v)}
            />
          </Flex>
        </Flex>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {kitMessages().common.cancel}
          </Button>
          <Button onClick={submit} disabled={busy || !email.trim()}>
            {kitMessages().people.sendInvitation}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
