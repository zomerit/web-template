import { kitMessages, type Connection, type ConnectScope, type ConnectTransport } from '@internal/lib'
import {
  Button,
  Callout,
  Checkbox,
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
import { useState } from 'react'

type Props = {
  open: boolean
  onOpenChange(open: boolean): void
  transport: ConnectTransport
  scopes: ConnectScope[]
  onCreated(connection: Connection): void
}

const EXPIRY_DAYS = [30, 90, 180, 365]

/** RFC 0153 §8.2 — a name, what it may do, an expiry; the token is shown once, with Copy. */
export function PersonalTokenDialog({ open, onOpenChange, transport, scopes, onCreated }: Props) {
  const m = kitMessages().connect
  const [name, setName] = useState('')
  const [chosen, setChosen] = useState<string[]>(scopes.map((s) => s.name))
  const [days, setDays] = useState('90')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [token, setToken] = useState<string | null>(null)

  const close = (next: boolean) => {
    if (!next) {
      setName('')
      setToken(null)
      setError(null)
      setChosen(scopes.map((s) => s.name))
    }
    onOpenChange(next)
  }

  const create = async () => {
    setBusy(true)
    setError(null)
    try {
      const made = await transport.createPersonalToken({ name: name.trim(), scopes: chosen, expiresInDays: Number(days) })
      setToken(made.token)
      onCreated(made.connection)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        {error && <Callout type="error">{error}</Callout>}
        <DialogHeader>
          <DialogTitle>{token ? m.tokenCreated : m.newToken}</DialogTitle>
          {token && <DialogDescription>{m.tokenShownOnce}</DialogDescription>}
        </DialogHeader>
        {token ? (
          <Flex direction="column" gap="2">
            <InputText aria-label={m.tokenCreated} value={token} readOnly />
            <Button variant="outline" onClick={() => void navigator.clipboard?.writeText(token)}>
              {m.copy}
            </Button>
          </Flex>
        ) : (
          <Flex direction="column" gap="3">
            <InputText aria-label={m.tokenName} placeholder={m.tokenNamePlaceholder} value={name} onValueChange={setName} />
            <Flex direction="column" gap="1">
              <Text role="caption" color="muted">
                {m.tokenScopes}
              </Text>
              {scopes.map((scope) => (
                <Checkbox
                  key={scope.name}
                  label={scope.label}
                  checked={chosen.includes(scope.name)}
                  onCheckedChange={(on) =>
                    setChosen((c) => (on === true ? [...new Set([...c, scope.name])] : c.filter((s) => s !== scope.name)))
                  }
                />
              ))}
            </Flex>
            <Flex direction="column" gap="1">
              <Text role="caption" color="muted">
                {m.tokenExpiry}
              </Text>
              <Select
                aria-label={m.tokenExpiry}
                items={EXPIRY_DAYS.map((d) => ({ value: String(d), label: m.days(d) }))}
                value={days}
                onValueChange={(v) => v && setDays(v)}
              />
            </Flex>
          </Flex>
        )}
        <DialogFooter>
          {token ? (
            <Button onClick={() => close(false)}>{kitMessages().common.done}</Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => close(false)}>
                {kitMessages().common.cancel}
              </Button>
              <Button onClick={create} disabled={busy || !name.trim() || chosen.length === 0}>
                {m.createToken}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
