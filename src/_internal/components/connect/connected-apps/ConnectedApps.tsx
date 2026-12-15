import { connectApi, formatRelativeTime, kitMessages, toast, type Connection, type ConnectServer, type ConnectTransport } from '@internal/lib'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Callout,
  Card,
  Flex,
  Heading,
  InputText,
  Text,
} from '@internal/ui'
import { useEffect, useState, type ReactNode } from 'react'
import { HowToDialog } from './HowToDialog'
import { PersonalTokenDialog } from './PersonalTokenDialog'

export type ConnectedAppsProps = {
  /** The app's own detail under a connection: Otopic's recent changes with Undo. */
  renderDetail?: (connection: Connection) => ReactNode
  /** Test seam: the api the panel calls. */
  transport?: ConnectTransport
}

const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error))

/**
 * RFC 0153 §8.2 — the person's AI connectors: the address to paste, how to add it, each connected app
 * and personal token with Disconnect or Revoke, and New personal token. Mount it on the settings page.
 */
export function ConnectedApps({ renderDetail, transport = connectApi }: ConnectedAppsProps) {
  const m = kitMessages().connect
  const [server, setServer] = useState<ConnectServer | null>(null)
  const [connections, setConnections] = useState<Connection[]>([])
  const [error, setError] = useState<string | null>(null)
  const [howTo, setHowTo] = useState(false)
  const [newToken, setNewToken] = useState(false)
  const [ending, setEnding] = useState<Connection | null>(null)

  // State is set only after the answers arrive, never synchronously in the effect.
  const load = () =>
    Promise.all([transport.server(), transport.connections()]).then(
      ([info, list]) => {
        setError(null)
        setServer(info)
        setConnections(list)
      },
      (e: unknown) => setError(m.listFailed(errorText(e)))
    )

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once
  }, [])

  const copy = async () => {
    if (!server) return
    await navigator.clipboard?.writeText(server.mcpUrl)
    toast({ type: 'success', title: m.copied })
  }

  const end = async (connection: Connection) => {
    try {
      await transport.end(connection.id)
      setConnections((list) => list.filter((c) => c.id !== connection.id))
    } catch (e) {
      setError(errorText(e))
    } finally {
      setEnding(null)
    }
  }

  const scopeLabels = (names: string[]) => names.join(', ')

  return (
    <Flex direction="column" gap="4" data-component="ConnectedApps">
      <Flex direction="column" gap="1">
        <Heading role="heading" as="h2">
          {m.title}
        </Heading>
        {server && (
          <Text role="body" color="muted">
            {m.intro(server.appTitle)}
          </Text>
        )}
      </Flex>
      {error && <Callout type="error" actions={[{ label: kitMessages().common.retry, handler: load }]}>{error}</Callout>}
      {server && (
        <Card size="2" data-part="address">
          <Flex direction="column" gap="2">
            <Text role="label">{m.address}</Text>
            <Flex gap="2" align="center">
              <InputText aria-label={m.address} value={server.mcpUrl} readOnly className="flex-1" />
              <Button variant="outline" onClick={copy}>
                {m.copy}
              </Button>
            </Flex>
            <Flex>
              <Button variant="ghost" onClick={() => setHowTo(true)}>
                {m.howToAdd}
              </Button>
            </Flex>
          </Flex>
        </Card>
      )}
      <Flex direction="column" gap="2" data-part="connections">
        {server && connections.length === 0 && (
          <Text role="body" color="muted">
            {m.empty}
          </Text>
        )}
        {connections.map((connection) => {
          const used = connection.lastUsedAt
            ? m.usedAgo(formatRelativeTime(Date.parse(connection.lastUsedAt)))
            : m.neverUsed
          const meta =
            connection.kind === 'personal'
              ? [m.personalToken, connection.expiresAt ? m.expiresOn(date(connection.expiresAt)) : '', used]
              : [m.connectedOn(date(connection.createdAt)), used]
          return (
            <Card key={connection.id} size="2" data-part="connection">
              <Flex direction="column" gap="2">
                <Flex justify="between" align="center" gap="3">
                  <Flex direction="column" gap="1">
                    <Text role="label">{connection.name}</Text>
                    <Text role="caption" color="muted">
                      {[...meta.filter(Boolean), scopeLabels(connection.scopes)].join(' · ')}
                    </Text>
                  </Flex>
                  <Button variant="outline" size="sm" onClick={() => setEnding(connection)}>
                    {connection.kind === 'personal' ? m.revoke : m.disconnect}
                  </Button>
                </Flex>
                {renderDetail?.(connection)}
              </Flex>
            </Card>
          )
        })}
      </Flex>
      {server && (
        <Flex>
          <Button variant="outline" onClick={() => setNewToken(true)}>
            {m.newToken}
          </Button>
        </Flex>
      )}
      {server && <HowToDialog open={howTo} onOpenChange={setHowTo} mcpUrl={server.mcpUrl} />}
      {server && (
        <PersonalTokenDialog
          open={newToken}
          onOpenChange={setNewToken}
          transport={transport}
          scopes={server.scopes}
          onCreated={(connection) => setConnections((list) => [connection, ...list])}
        />
      )}
      <AlertDialog open={ending !== null} onOpenChange={(open) => !open && setEnding(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{ending ? m.endTitle(ending.name) : ''}</AlertDialogTitle>
            <AlertDialogDescription>{m.endMessage}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{kitMessages().common.cancel}</AlertDialogCancel>
            <AlertDialogAction onClick={() => ending && void end(ending)}>
              {ending?.kind === 'personal' ? m.revoke : m.disconnect}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Flex>
  )
}
