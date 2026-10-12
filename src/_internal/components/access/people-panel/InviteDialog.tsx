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

const message = (error: unknown) => (error instanceof Error ? error.message : 'Could not send the invitation.')

/** RFC 0124 §5.4 — name, email and role; a refusal (already in, already invited) is shown inline. */
export function InviteDialog({ open, onOpenChange, transport, roles, defaultRole, inviteOnly, onInvited }: Props) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [roleKey, setRoleKey] = useState(defaultRole)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    setBusy(true)
    setError(null)
    try {
      await transport.invite({ email: email.trim(), name: name.trim() || undefined, roleKey })
      setName('')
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
          <DialogTitle>Invite people</DialogTitle>
          <DialogDescription>
            {inviteOnly
              ? 'This app is invite-only, so an invitation is the only way in.'
              : 'They join in the role you choose, which signing up on their own can’t do.'}
          </DialogDescription>
        </DialogHeader>
        <Flex direction="column" gap="3">
          <InputText aria-label="Name" placeholder="Name (optional)" value={name} onValueChange={setName} />
          <InputText
            aria-label="Email"
            type="email"
            placeholder="Email"
            value={email}
            onValueChange={setEmail}
            disabled={busy}
          />
          <Flex direction="column" gap="1">
            <Text role="caption" color="muted">
              Role
            </Text>
            <Select
              aria-label="Role"
              items={roles.map((r) => ({ value: r.key, label: r.name }))}
              value={roleKey}
              onValueChange={(v) => v && setRoleKey(v)}
            />
          </Flex>
        </Flex>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy || !email.trim()}>
            Send invitation
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
